import base64
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
import json
import logging
import re
import secrets
import textwrap
import traceback
from typing import Callable, Tuple
import uuid

# Note: using cryptodome because cryptography doesn't support
# decrypting GCM without tag validation, but using cryptography
# because cryptodome doesn't support generating CSRs
from Cryptodome.Cipher import AES, PKCS1_OAEP
from Cryptodome.Hash import SHA256
from Cryptodome.PublicKey import RSA
from Cryptodome.PublicKey.RSA import RsaKey
from Cryptodome.Signature import PKCS1_v1_5
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from lxml import etree
import lxml.builder
import requests
from requests.auth import HTTPBasicAuth

import curlinate
import regex_accountant.fetcher_api as api
import regex_accountant.fetcher_utils as utils


XFA_CLIENTHELLO = "FgMBAVgBAAFUAwNqudXBgh2uWUxhdAB4wwaood5YTncNkVG9ZtocOfQGpQAArMAwwCzAKMAkwBTACgClAKMAoQCfAGsAagBpAGgAOQA4ADcANgCIAIcAhgCFwDLALsAqwCbAD8AFAJ0APQA1AITAL8ArwCfAI8ATwAkApACiAKAAngBnAEAAPwA+ADMAMgAxADAAmgCZAJgAlwBFAEQAQwBCwDHALcApwCXADsAEAJwAPAAvAJYAQQAHwBHAB8AMwAIABQAEwBLACAAWABMAEAANwA3AAwAKAP8BAAB/AAAAJgAkAAAhZGV2aWNlcy5wbGF0Zm9ybS5lYXJseXdhcm5pbmcuY29tAAsABAMAAQIACgAcABoAFwAZABwAGwAYABoAFgAOAA0ACwAMAAkACgAjAAAADQAgAB4GAQYCBgMFAQUCBQMEAQQCBAMDAQMCAwMCAQICAgMADwABAQ=="


@dataclass
class Config(api.Config):

    app_version: str
    app_version_code: str
    api_username: str
    api_password: str
    sdk_unlock_key: str
    phone_number: str
    password: str


@dataclass
class Session(api.Session):

    device_id: str
    android_id: str
    bssid: str
    consent_data: str
    private_key_str: str

    @property
    def private_key(self) -> RSA.RsaKey:
        return RSA.import_key(self.private_key_str)

    risk_url: str = ""
    sp_context: str = ""
    teid: str = ""

    p2p_token: str = ""


Context = api.Context[Config, Session]


E = lxml.builder.ElementMaker()


class Fetcher(api.Fetcher):
    def _get_hwid(self, ctx: Context):
        assert ctx.session
        return f"2-{ctx.session.android_id}-{ctx.config.sdk_unlock_key}"

    def _check_approved(self, ctx: Context):
        resp = requests.get(
            "https://api.zellepay.com/client-version",
            params={
                "client": "android",
                "version": ctx.config.app_version,
            },
            auth=HTTPBasicAuth(ctx.config.api_username, ctx.config.api_password),
        )
        resp.raise_for_status()
        assert resp.json()["approved"]

    def _do_sessionhello(self, session: curlinate.Session) -> Tuple[RsaKey, str]:
        resp = session.post("https://devices.platform.earlywarning.com/sessionhello")
        resp.raise_for_status()
        public_key = RSA.import_key(resp.text)
        session_tag = resp.headers["X-Auth-SessionTag"]
        return public_key, session_tag

    def _generate_session_key(
        self,
    ) -> Tuple[bytes, bytes, Callable[[RsaKey], bytes]]:
        # Generate 256-bit key for AES
        symmetric_key = secrets.token_bytes(256 // 8)
        # Use 96-bit IV for GCM mode
        init_vector = secrets.token_bytes(96 // 8)
        # Construct session key from ASCII(!) representation of key and IV
        session_key = (symmetric_key.hex() + ":" + init_vector.hex()).encode()
        # Pad session key to 129(!) bytes
        session_key += b"\x00" * (128 + 1 - len(session_key))
        # Encrypt session key to server public key
        session_key_encryptor = lambda server_public_key: PKCS1_OAEP.new(
            server_public_key
        ).encrypt(session_key)
        # Return everything
        return (
            symmetric_key,
            init_vector,
            session_key_encryptor,
        )

    def _encrypt_xfa_message(
        self,
        symmetric_key: bytes,
        init_vector: bytes,
        xfa_message: str,
    ) -> bytes:
        encrypted_xfa_message = AES.new(
            symmetric_key, AES.MODE_GCM, nonce=init_vector
        ).encrypt(xfa_message.encode())
        return encrypted_xfa_message

    def _decrypt_xfa_message(
        self, symmetric_key: bytes, init_vector: bytes, encrypted_xfa_message: bytes
    ) -> str:
        return (
            AES.new(symmetric_key, AES.MODE_GCM, nonce=init_vector)
            .decrypt(encrypted_xfa_message)
            .decode()
        )

    def _do_xfa_request_encrypted(
        self,
        session: curlinate.Session,
        session_tag: str,
        encrypted_session_key: bytes,
        encrypted_xfa_message: bytes,
        nonce: str,
    ) -> bytes:
        req_body = (
            b"\x01\x00\x00\x01\x00"
            + encrypted_session_key
            + b"\x00"
            + len(encrypted_xfa_message).to_bytes(4, byteorder="big")
            + encrypted_xfa_message
        )
        resp = session.post(
            "https://devices.platform.earlywarning.com/xfa",
            headers={
                "Call-Id": nonce,
                "Content-Type": "text/xml",
                "User-Agent": "Android 7.0.2-1-5",
                "X-Auth-SessionTag": session_tag,
            },
            data=req_body,
        )
        resp.raise_for_status()
        return resp.content

    def _raise_for_status_xfa(
        self, ctx: Context, xfa_tree: etree._Element, expected_status: int
    ):
        try:
            status = xfa_tree.find("RspStatus").text
            assert status == str(expected_status), f"RspStatus {status}"
        except Exception:
            if ctx.debug:
                traceback.print_exc()
                import pdb

                pdb.set_trace()
            raise

    def _do_xfa_request(
        self,
        ctx: Context,
        session: curlinate.Session,
        session_tag: str,
        symmetric_key: bytes,
        init_vector: bytes,
        encrypted_session_key: bytes,
        xfa_message: str,
        nonce: str,
        expected_status: int,
    ) -> etree._Element:
        encrypted_xfa_request = self._encrypt_xfa_message(
            symmetric_key, init_vector, xfa_message
        )
        encrypted_xfa_response = self._do_xfa_request_encrypted(
            session,
            session_tag,
            encrypted_session_key,
            encrypted_xfa_request,
            nonce,
        )
        xfa_response = self._decrypt_xfa_message(
            symmetric_key, init_vector, encrypted_xfa_response
        )
        xfa_tree = etree.fromstring(xfa_response)
        self._raise_for_status_xfa(ctx, xfa_tree, expected_status)
        return xfa_tree

    def _get_xfa_requestor(
        self,
        ctx: Context,
        session: curlinate.Session,
        session_tag: str,
        symmetric_key: bytes,
        init_vector: bytes,
        encrypted_session_key: bytes,
    ) -> Callable[[str, str, int], etree._Element]:
        def requestor(
            xfa_message: str, nonce: str, expected_status: int
        ) -> etree._Element:
            return self._do_xfa_request(
                ctx,
                session,
                session_tag,
                symmetric_key,
                init_vector,
                encrypted_session_key,
                xfa_message,
                nonce,
                expected_status,
            )

        return requestor

    def _cursed_linewrap(self, text):
        return "\r\n".join(textwrap.wrap(text, width=72))

    def _get_generic_message(
        self,
        ctx: Context,
        message: lxml.builder.ElementMaker,
    ) -> Tuple[str, str]:
        assert ctx.session
        nonce = str(uuid.uuid4())
        device_sig = self._cursed_linewrap(
            base64.b64encode(
                PKCS1_v1_5.new(ctx.session.private_key).sign(SHA256.new(nonce.encode()))
            ).decode(),
        )
        return (
            etree.tostring(
                E.data(
                    E.DevId(ctx.session.device_id),
                    E.Type("Android"),
                    E.Ver("7.0.2"),
                    E.DevSig(device_sig),
                    E.sdkUnlock(ctx.config.sdk_unlock_key),
                    message,
                ),
                pretty_print=False,
            )
            .decode()
            .replace("&#13;", "\r")
        ), nonce

    def _get_device_data(self, ctx: Context) -> object:
        assert ctx.session
        return {
            "deviceSignals": {
                "batteryHealth": "2",
                "batteryTemperature": "272",
                "deviceBatteryLevel": "100",
                "deviceBatteryStatus": "5",
                "deviceOrientation": "0",
            },
            "deviceTags": {"androidId": ctx.session.android_id},
            "location": {"locationProvider": "NetWork/WiFi"},
            "mnoNetwork": {
                "carrierName": "CC Network",
                "isoCountryCode": "us",
                "networkOperator": "310410",
                "simOperator": "310410",
                "subscriberId": "unknown",
            },
            "profileFirmwareAttributes": {
                "baseOS": "",
                "bootloader": "bluejay-1.2-9894665",
                "buildId": "TQ3A.230705.001",
                "displayBuildId": "TQ3A.230705.001.2023071100",
                "kernelVersion": "5.10.186-android13-4-g66f9995aa3d3",
                "osName": "UNKNOWN_VERSION",
                "osVersion": "13",
                "radioVersion": "g5123b-116954-230511-B-10112789",
                "sdkInt": "33",
            },
            "profileHardwareAttributes": {
                "board": "bluejay",
                "cpuCount": "8",
                "externalStorageState": "mounted",
                "fingerprint": "google/bluejay/bluejay:13/TQ3A.230705.001/2023071100:user/release-keys",
                "freeDiskSpace": "0",
                "freeSdMemory": "63974825984",
                "hardware": "bluejay",
                "hardwareSerial": "unknown",
                "heightPixels": "2142",
                "mhs": "mipm,mhac,mhtse,mhgy,mhla,mhbt,mhgsm,mhcfl,mhcf,mhhs,mhnfc,mhar,mhbt,mhmc,mhbp,mhls,mhcr,mhgps,mhwi,mhra",
                "ram": "5841559552",
                "telephonyType": "gsm",
                "totalDiskSpace": "1232289792",
                "totalSdMemory": "118396899328",
                "widthPixels": "1080",
            },
            "profileModel": {
                "brand": "google",
                "device": "bluejay",
                "isAirplaneMode": "false",
                "isEmulator": "false",
                "manufacturer": "Google",
                "model": "Pixel 6a",
                "product": "bluejay",
            },
            "profileSoftwareAttributes": {
                "appPackageName": "com.zellepay.zelle",
                "deviceLanguage": "en-us",
                "deviceTime": str(int(datetime.now().timestamp())),
                "deviceTimezoneId": "-28800",
                "packageVersion": ctx.config.app_version,
                "packageVersionCode": ctx.config.app_version_code,
            },
            "secondaryIdentifiers": {
                "bssid": ctx.session.bssid,
                # https://opencellid.org/#zoom=17&lat=37.768936&lon=-122.440567
                "gsmCellId": "157568672",
                "gsmLocationAreaCode": "40497",
                "gsmPsc": "0",
                "phoneNumber": f"1{ctx.config.phone_number}",
                "ssid": "xfinitywifi",
            },
            "simCard": {
                "simCountryIso": "us",
                "simOperatorName": "CC Network",
                "simSerialNumber": "unknown",
            },
        }

    def _get_start_risk_session_for_add_device_message(
        self,
        ctx: Context,
    ) -> Tuple[str, str, int]:
        assert ctx.session
        client_public_key = ctx.session.private_key.public_key()
        assoc_private_key = rsa.generate_private_key(
            public_exponent=65537, key_size=2048
        )
        assoc_csr = (
            x509.CertificateSigningRequestBuilder()
            .subject_name(
                x509.Name(
                    [
                        x509.NameAttribute(NameOID.COUNTRY_NAME, "US"),
                        x509.NameAttribute(NameOID.STATE_OR_PROVINCE_NAME, "Illinois"),
                        x509.NameAttribute(NameOID.LOCALITY_NAME, "Chicago"),
                        x509.NameAttribute(
                            NameOID.ORGANIZATION_NAME, "Authentify Inc."
                        ),
                        x509.NameAttribute(
                            NameOID.ORGANIZATIONAL_UNIT_NAME, "Development"
                        ),
                        x509.NameAttribute(NameOID.COMMON_NAME, "authentify.com"),
                        x509.NameAttribute(
                            NameOID.EMAIL_ADDRESS,
                            ctx.config.phone_number,  # yes, really
                        ),
                    ]
                )
            )
            .sign(assoc_private_key, hashes.SHA256())
        )
        msg, nonce = self._get_generic_message(
            ctx,
            E.Message(
                E.DeviceCaps("1"),
                E.Assn(
                    E.assocCert(
                        assoc_csr.public_bytes(serialization.Encoding.PEM)
                        .decode()
                        .replace("CERTIFICATE REQUEST", "NEW CERTIFICATE REQUEST")
                    ),
                    id="",
                    Name="",
                ),
                E.Crypto(client_public_key.export_key("PEM").decode()),
                E.Hwid(self._get_hwid(ctx)),
                E.user(ctx.config.phone_number),
                E.appAuthentifiers(
                    E.authentifier("AndroidFingerprintReader", Enrolled="false"),
                ),
                E.consent(ctx.session.consent_data),
                E.riskReason("addDevice"),
                E.BioState("0"),
                E.clientLoc(latitude="37.768936", longitude="-122.440567"),
                E.deviceData(json.dumps(self._get_device_data(ctx))),
                E.caBundle(version="0"),
                E.sharedSecret(str(uuid.uuid4())),
                type="StartRiskSession",
            ),
        )
        return msg.replace("<Crypto>", "<Crypto >"), nonce, 0

    def _get_risk_url(self, xfa_tree: etree._Element) -> str:
        return xfa_tree.find("Message").find("riskUrl").text

    def _get_teid(self, xfa_tree: etree._Element) -> str:
        return xfa_tree.find("Message").find("Teid").text

    def _get_sp_context(self, xfa_tree: etree._Element) -> str:
        return xfa_tree.find("Message").find("spContext").text

    def _get_start_risk_session_for_login_mobile_message(
        self,
        ctx: Context,
    ) -> Tuple[str, str, int]:
        assert ctx.session
        return (
            *self._get_generic_message(
                ctx,
                E.Message(
                    E.userState("1"),
                    E.Hwid(self._get_hwid(ctx)),
                    E.consent(ctx.session.consent_data),
                    E.riskReason("loginMobile"),
                    E.BioState("0"),
                    E.deviceData(json.dumps(self._get_device_data(ctx))),
                    E.sharedSecret(str(uuid.uuid4())),
                    type="StartRiskSession",
                ),
            ),
            20,
        )

    def _get_state_check_message(
        self,
        ctx: Context,
    ) -> Tuple[str, str, int]:
        return (
            *self._get_generic_message(
                ctx,
                E.Message(
                    E.userState("1"),
                    E.Hwid(self._get_hwid(ctx)),
                    E.user(ctx.config.phone_number),
                    E.BioState("0"),
                    E.caBundle(version="0"),
                    type="StateCheck",
                ),
            ),
            0,
        )

    def _get_connect_message(
        self,
        ctx: Context,
        msg_subtype: str,
        connecting_data: etree._Element,
        *,
        include_nonce: bool,
    ) -> Tuple[str, str, int]:
        assert ctx.session
        nonce = base64.b64encode(secrets.token_bytes(256)).decode()
        msg, nonce = self._get_generic_message(
            ctx,
            E.Message(
                E.userState("1"),
                E.Teid(ctx.session.teid),
                E.Hwid(self._get_hwid(ctx)),
                *([E.nonce(self._cursed_linewrap(nonce))] if include_nonce else []),
                E.msgSubType(msg_subtype),
                E.credReason("risk"),
                E.spContext(ctx.session.sp_context),
                E.riskUrl(ctx.session.risk_url),
                E.BioState("0"),
                connecting_data,
                type="Connect",
            ),
        )
        return msg.replace("<ClientPwd>", "<ClientPwd >"), nonce, 0

    def _get_end_message(
        self,
        ctx: Context,
    ) -> Tuple[str, str, int]:
        return (
            *self._get_generic_message(
                ctx,
                E.Message(
                    E.userState("1"),
                    E.Hwid(self._get_hwid(ctx)),
                    E.BioState("0"),
                    type="End",
                ),
            ),
            0,
        )

    def _do_zelle_request(
        self, ctx: Context, endpoint: str, body: dict
    ) -> requests.Response:
        return requests.post(
            f"https://api.zellepay.com/{endpoint}",
            headers={
                "Client-Version": f"Zelle/{ctx.config.app_version} (Android)",
                "P2P-User": ctx.config.phone_number,
            },
            auth=HTTPBasicAuth(ctx.config.api_username, ctx.config.api_password),
            json=body,
        )

    def _do_device_enrollment_request(self, ctx: Context, risk_url: str) -> None:
        resp = self._do_zelle_request(
            ctx,
            "device-enrollment",
            {
                "phoneNumber": ctx.config.phone_number,
                "riskUrl": risk_url,
            },
        )
        resp.raise_for_status()

    def _do_sessions_request(self, ctx: Context, risk_url: str) -> Tuple[bool, dict]:
        resp = self._do_zelle_request(
            ctx,
            "sessions",
            {
                "token": ctx.config.phone_number,
                "forgotPassword": False,
                "riskUrl": risk_url,
            },
        )
        assert resp.status_code in {201, 428}
        return resp.status_code == 201, resp.json()

    def _do_verify_otp(self, ctx: Context, risk_url: str, otp: str) -> None:
        resp = self._do_zelle_request(
            ctx,
            "verify",
            {
                "otp": otp,
                "riskUrl": risk_url,
            },
        )
        resp.raise_for_status()

    def authenticate(self, ctx: Context) -> Session:
        self._check_approved(ctx)
        ctx.session = Session(
            device_id=str(uuid.uuid4()),
            android_id=secrets.token_hex(8),
            bssid=re.sub(r"(..)", r"\1:", secrets.token_hex(6)).rstrip(":"),
            consent_data=f"{datetime.now().strftime('%Y-%m-%d')},{str(uuid.uuid4())},Electronic Service Agreement v{ctx.config.app_version} - com.zellepay.zelle",
            private_key_str=RSA.generate(1024).export_key().decode(),
        )
        # Use same keys for all sessions, to match observed behavior.
        (
            symmetric_key,
            init_vector,
            session_key_encryptor,
        ) = self._generate_session_key()
        # It's required to use the same TCP connection for both
        # sessionhello and xfa requests.
        with curlinate.Session(clienthello=XFA_CLIENTHELLO) as session:
            logging.debug(f"Zelle: Performing primary XFA sessionhello")
            server_public_key, session_tag = self._do_sessionhello(session)
            requestor = self._get_xfa_requestor(
                ctx,
                session,
                session_tag,
                symmetric_key,
                init_vector,
                session_key_encryptor(server_public_key),
            )
            logging.debug(f"Zelle: Starting risk session to register new device")
            add_device_risk_url = self._get_risk_url(
                requestor(
                    *self._get_start_risk_session_for_add_device_message(
                        ctx,
                    ),
                )
            )
            logging.debug(f"Zelle: Enrolling device with API")
            self._do_device_enrollment_request(ctx, add_device_risk_url)
            logging.debug(f"Zelle: Checking risk state")
            requestor(*self._get_state_check_message(ctx))
            logging.debug(f"Zelle: Starting risk session to authenticate device")
            login_mobile_resp = requestor(
                *self._get_start_risk_session_for_login_mobile_message(
                    ctx,
                ),
            )
            ctx.session.risk_url = self._get_risk_url(login_mobile_resp)
            ctx.session.teid = self._get_teid(login_mobile_resp)
            ctx.session.sp_context = self._get_sp_context(login_mobile_resp)
            logging.debug(f"Zelle: Connecting teid with device cellular network")
            requestor(
                *self._get_connect_message(
                    ctx,
                    "chkMobileAuth",
                    E.UserData("CC Network"),
                    include_nonce=True,
                )
            )
            logging.debug(f"Zelle: Closing primary XFA connection")
            requestor(*self._get_end_message(ctx))
        seen_errors = set()
        while True:
            logging.debug(f"Zelle: Checking session authentication status")
            authed, resp = self._do_sessions_request(ctx, ctx.session.risk_url)
            if authed:
                break
            error = resp["errorCode"]
            if error in seen_errors:
                raise RuntimeError(f"fell into a loop in state error: {error}")
            seen_errors.add(error)
            if error == "VERIFY_PASSWORD":
                # Open a new session for the password submission to
                # match observed behavior.
                (
                    symmetric_key,
                    init_vector,
                    session_key_encryptor,
                ) = self._generate_session_key()
                with curlinate.Session(clienthello=XFA_CLIENTHELLO) as session:
                    logging.debug(f"Zelle: Performing secondary XFA sessionhello")
                    server_public_key, session_tag = self._do_sessionhello(session)
                    requestor = self._get_xfa_requestor(
                        ctx,
                        session,
                        session_tag,
                        symmetric_key,
                        init_vector,
                        session_key_encryptor(server_public_key),
                    )
                    logging.debug(f"Zelle: Connecting teid with user account password")
                    requestor(
                        *self._get_connect_message(
                            ctx,
                            "chkPwd",
                            E.ClientPwd(
                                base64.b64encode(ctx.config.password.encode()).decode()
                            ),
                            include_nonce=False,
                        )
                    )
                    logging.debug(f"Zelle: Closing secondary XFA connection")
                    requestor(*self._get_end_message(ctx))
            elif error == "VERIFY_OTP_SMS":
                logging.debug(f"Zelle: Expecting SMS code to be sent")
                otp = utils.read_from_user(f"SMS code from {ctx.config.phone_number}: ")
                logging.debug(f"Zelle: Verifying SMS OTP")
                self._do_verify_otp(ctx, ctx.session.risk_url, otp)
            else:
                raise RuntimeError(f"unexpected risk engine error code: {error}")

        ctx.session.p2p_token = resp["session"]["token"]
        return ctx.session

    def _do_authenticated_zelle_request(
        self, ctx: Context, method: str, endpoint: str, body: dict = {}
    ) -> dict:
        assert ctx.session
        resp = requests.request(
            method,
            f"https://api.zellepay.com/{endpoint}",
            headers={
                "Client-Version": f"Zelle/{ctx.config.app_version} (Android)",
                "P2P-User": ctx.config.phone_number,
                "P2P-Token": ctx.session.p2p_token,
            },
            auth=HTTPBasicAuth(ctx.config.api_username, ctx.config.api_password),
            **({"json": body} if body else {}),
        )
        resp.raise_for_status()
        return resp.json()

    def check_auth(self, ctx: Context):
        self._do_authenticated_zelle_request(ctx, "get", "users/token/me")
        return True

    def get_transactions(
        self, ctx: Context, start_date: datetime, end_date: datetime
    ) -> list[api.Transaction]:
        _ = start_date
        _ = end_date
        txns = []
        resp = self._do_authenticated_zelle_request(ctx, "get", "v3/activity?limit=100")
        try:
            for txn in resp["activity"]:
                if txn["activityType"] in {"REQUEST_SENT"}:
                    continue
                ts = datetime.fromtimestamp(txn["timestamp"] / 1000)
                for group in txn["grouping"]:
                    if group["status"] in {"CANCELLED"}:
                        continue
                    assert group["status"] == "COMPLETED"
                    assert group["paymentType"] == "P2P"
                    amt = Decimal(group["amount"])
                    if txn["activityType"] == "SEND":
                        amt *= -1
                    elif txn["activityType"] == "RECEIVE":
                        pass
                    else:
                        raise RuntimeError(
                            f"unexpected activity type: {txn['activityType']}"
                        )
                    txns.append(
                        api.Transaction(
                            date_posted=ts,
                            date_cleared=ts,
                            currency="USD",
                            amount=amt,
                            source_uid=group["uuid"],
                            description=txn["memo"] or "no description provided",
                            client=group["peerName"],
                        )
                    )
        except Exception:
            if ctx.debug:
                traceback.print_exc()
                import pdb

                pdb.set_trace()
            raise
        txns.reverse()
        return txns
