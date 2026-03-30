const doJavaHooks = false;
const showCryptLogs = true;
const showCryptLogsBinaryToo = false;
const showCryptLogsHashToo = false;
const doFucking = false;

function log(...arg) {
  console.log(new Date().toISOString(), ...arg);
}

function displayStackTrace() {
  log(
    Java.use("android.util.Log").getStackTraceString(
      Java.use("java.lang.Exception").$new(
        "Displaying stack trace for debugging...",
      ),
    ),
  );
}

function displayBacktrace(context) {
  log(
    Thread.backtrace(context, Backtracer.ACCURATE)
      .map(DebugSymbol.fromAddress)
      .join("\n"),
  );
}

// https://stackoverflow.com/a/8809472
function generateUUID() {
  var d = new Date().getTime();
  var d2 =
    (typeof performance !== "undefined" &&
      performance.now &&
      performance.now() * 1000) ||
    0;
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    var r = Math.random() * 16;
    if (d > 0) {
      r = ((d + r) % 16) | 0;
      d = Math.floor(d / 16);
    } else {
      r = ((d2 + r) % 16) | 0;
      d2 = Math.floor(d2 / 16);
    }
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function generateShittyBase64() {
  const byteCount = 128;
  const randomBytes = new Uint8Array(byteCount);

  for (let i = 0; i < byteCount; i++) {
    randomBytes[i] = Math.floor(Math.random() * 256);
  }

  let base64String = "";
  const base64Chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  for (let i = 0; i < randomBytes.length; i += 3) {
    const chunk =
      (randomBytes[i] << 16) | (randomBytes[i + 1] << 8) | randomBytes[i + 2];
    base64String +=
      base64Chars[(chunk >> 18) & 63] +
      base64Chars[(chunk >> 12) & 63] +
      base64Chars[(chunk >> 6) & 63] +
      base64Chars[chunk & 63];
  }

  base64String = base64String.slice(0, 170) + "A=";

  base64String =
    base64String.slice(0, 72) +
    "\r\n" +
    base64String.slice(72, 144) +
    "\r\n" +
    base64String.slice(144, 172);

  return base64String;
}

// https://stackoverflow.com/a/68246865
function getStdString(stdstr) {
  const isLong = stdstr.readU8() & 1;
  if (isLong) {
    return stdstr
      .add(Process.pointerSize * 2)
      .readPointer()
      .readCString();
  } else {
    return stdstr.add(1).readCString();
  }
}

function writeStdString(stdstr, contents) {
  // Warning! Written string must be same length as original
  const isLong = stdstr.readU8() & 1;
  if (isLong) {
    return stdstr
      .add(Process.pointerSize * 2)
      .readPointer()
      .writeUtf8String(contents);
  } else {
    stdstr.add(1).writeUtf8String(contents);
  }
}

const shittyCSR = `-----BEGIN NEW CERTIFICATE REQUEST-----
MIIC3DCCAcQCAQAwgZYxCzAJBgNVBAYTAlVTMREwDwYDVQQIDAhJbGxpbm9pczEQ
MA4GA1UEBwwHQ2hpY2FnbzEYMBYGA1UECgwPQXV0aGVudGlmeSBJbmMuMRQwEgYD
VQQLDAtEZXZlbG9wbWVudDEXMBUGA1UEAwwOYXV0aGVudGlmeS5jb20xGTAXBgkq
hkiG9w0BCQEWCjkwOTQwNzI3MjEwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEK
AoIBAQC9Dkd/oes4SyOdaTqASa7JQjPdIi2+pvoMP4KxC7NhNc9DuL0MW+QFHV29
MmR5UnGkvfU7w0Y589oNJraKWBz6N9C6JGoRftzVJhhOdsZ/ywB2+4ZKlwjtbyDn
lOWfla4z1JQRFqUq72kepjYXgVH2ZMfzNUXmu1MUxLvD9A12PidPHsxqsH8Orf54
QBWgYcV/Hlhah5YoBJhhqcXjerndbAEbfz8MygZ0ztgkWRgwCSt1Qrf9A52vpHwU
Uaov8fbq8d2c5NhYV9RLdj3yRtVWA+ALxkoOFxwBCnl535OQmyKufMfS6x2WA4w9
FpsnfSRsnxjpAm9n3V7nrfAIlnzTAgMBAAGgADANBgkqhkiG9w0BAQsFAAOCAQEA
hwqbxmXAAfsWnlxXsMHowR5h6KkdAK82kSOv4G69brup7P3BBxX2ZQwZd42Xfewy
S3uu/tIvjeo7smEXLDSlz5xsTW5hU4X0pseF1f8CcGXTjGTIfn0PIv67Lfvn7DjI
cryrnts9bFH0D+6GHy8RIIjp+ZIl0/nfLFpws+N2GctJ4ZY7gaHlJPlkuTTkpfBt
/QL0FhsVlo5dHsY5NaYNYdlUEGf0R4fbN9Xu8dX7Rnv0SiukIcK0HXkJ2Md8OFt7
Zmh2jQvY3FWmEB/I4j0rRN+RFaDEfTuQCiwnlQsDtl2eOXtgHlAu95UryZYkB4Ug
uKVOdtoBFjr8bYmguWDAoQ==
-----END NEW CERTIFICATE REQUEST-----
`;

const shittyPubkey = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCaY2zuKYQmWCe30CcLvbOkj87y
GwcLCv6kZYCoY3MIG9zODxQUfd7NomLFV89TrXSQF93XR/ybpdTp2mQbXTF0xZsp
2tMcgwxce4cwQM6lK5E5WBmnxfFxOp0/OV00mk6DCKhJb/ROCpxHEKRGfwCa9UTB
+bYZeHsxZ8jHHR7N5QIDAQAB
-----END PUBLIC KEY-----
`;

const shittyPrivkey = `-----BEGIN RSA PRIVATE KEY-----
MIICXQIBAAKBgQCaY2zuKYQmWCe30CcLvbOkj87yGwcLCv6kZYCoY3MIG9zODxQU
fd7NomLFV89TrXSQF93XR/ybpdTp2mQbXTF0xZsp2tMcgwxce4cwQM6lK5E5WBmn
xfFxOp0/OV00mk6DCKhJb/ROCpxHEKRGfwCa9UTB+bYZeHsxZ8jHHR7N5QIDAQAB
AoGAGDh36uctebyDwqUPsxpYN/1tqHLQCI35g/3+kKxFbCS+377i1hInJZiPqUkM
2CJSspZj8bWz7hE2lVdzNA3LR7mlUFXqGWNb8tFYhbX3cRBu/Bm0T/9T48e7szKH
vb6aUBlv5M5GUiKHszyUvVm28yBN5ePN51yGa4ogmSG842MCQQDFbqrlEhJ3phph
1x2h1tcfKe5SporBKek+CV8wbz9IjJJd81xejyOkx8Ao/sxswKJAykGymC7KgAfN
GLQNCnXTAkEAyC/utr+f+bZ0KkMZt60xqQ4NyirGxvUxhX+L+EYILy8K+pusHU5l
zFs2Qx0hkZBct+OblknllurjrIl5c7NCZwJBALICsE9N1hzPRSZGYM9U+C1/DwSy
aJT1hvmKVatEAtkU9buD+xq/ELI38EiGRCciIKkuM8IleLrYaTBBP8YqUkUCQG+G
fKglI5u7sQXmcgppG7SCFt6dbDZlXVxxTWpYobCfta8eUQnWplHuMtG7BfuRgIYV
8JUOwDCO1Z5GzHnP0VsCQQCNcFTRCVbNRQdtlB0r3ciPiT2BhCCJQeqC7NMOCZnS
mdb5TRHpA6SREPZVYsBserT3z45MkmhcCDQ1SU2WPlpH
-----END RSA PRIVATE KEY-----
`;

const shittyDeviceSigs = [
  "UDZXuriypKFfhyNdY7UKT0qJwwlBtDM96l8mR3jEQ91zVc+yqGD8hnlzrLtFmjDN0OBFDP59\r\n6KZVO+WQhgRacNZ79dzD3wx3+qGvtRuyFdmNjNNkcaZQqzOUAlRAeVjoBNVxsOXq9Y4QrrWb\r\nAmVvn2GvCTXc3Y/01fpPkJtzm7Q=",
  "EZ8+N9bEKo/Fe7awEIo9n6J/RfWLngtM7H2LWXR5KBM7qQa+CYqgrWwtXO71fpcCjZ6a86Gu\r\nDzkeaqjfS/1HfMesEqLmb3n3K2Gwk49P8VBBtR0/taTIlbY532Lh+DeTrtowIsguzDcW8hS7\r\n6KjSPpUOaYLgqAZCZOVaETeomJo=",
  "K2W1077EB1vE5BUrbmogEJ1lM+EJJh5aDTGYOV1kBRx/t4yTVj23MX7IuQ9LfaqVW3Xvr4RU\r\nkw8x6IwO1+cGLoitrRq0O+cmKM51wz9SA2ZFrHaXTXmXXXoZy/rYh3Tx7tjShKUbfaZvl8X7\r\nsRYGOUYwTSa3TwhSUnlVekMVfSc=",
  "MsVCfndI7jPcx8Watb1RhKCUsquZ2PcwHClyXGW1rS7KDLOX9SK3yrnO1UqVBCCnyHQwLqgT\r\nEyQbpEJ524wniVGhfaas6ytnCfMhe3SjS+5zNuE7d4bWHVmHlEK+mIRSL+WycRT7ozI9SF/t\r\nzVGkELE6gKsn0GD4gKugPFpd60A=",
  "jrlwV0ji4uncOBagdEqVhlQQPX4CZaUeh592+93ZUIyodp0P3qO6v1nVBOVXeHp2ETRqj/TZ\r\nuWPwk8F286BX73Q0cXaWINDqGYTfCVUsb/lw8lhwM6OjAp5+4mHabOKcieFvJtqJnLTAG1TD\r\nbW5zViF/yCkgeGh6SR3WDofu8Q0=",
  "b2eEpACMhBRtbC9OLnFLT2HDqL4Dwz+/jXyHO2bXZIAE9AbfUvbJZ7vxulBCPTsSuG7EjSha\r\nWiOuPG4kDbKofZTf6tF9YjkvhacWYqd5CbQZ3CvkXMio5B0xhwQzxJxMWq9TYHVYMLigr+cK\r\ns6Gw+oXJ/lfUbBGMHsJI/s/bBwI=",
  "Ji+IakWO5wWVat7J6GLYGSItyYZfcYYAMZcw/R63OB45f2DSft16YdSLDe4j1P+A9EuzJvXO\r\nDlXc5AXyFkNPWqS/6eYl3CVyq04HM2OVOHAlkDx9sOgqwTiVpgnhx+SxVgwp/q3fgC9J0C8H\r\nZqioXiB/2gv4zpeM/hczFtSprio=",
  "XOu3IjoefpbbCWf2VvHEo74aMeE1xiNca1JQ1P3ZEvsN3Bwgh++bxsuSoGWyrydRdU4AU16q\r\nSOUySBqlzLP1bvNzOywuWEaN1dYquqF6F2BodWqWl5MyNfxwXyPVR9IocoewBaRozuBhXyjF\r\nHZQeylj1m4vjoGXDAATdza/z+lM=",
  "AFkthITZKMUpi18b9LLb3nfwJJUZoJmi6OGj2kJwTdTjC9JYs4szQakBA8y4CwoezeZoVjYL\r\ncuYTaMqCuNs3jVCqNUqOcIu4ihzSu3LK5tUM8xEkPUILF7tpFYi/Bow1rdOoT5hHgLYV+N5C\r\nsp5uHPXW5c/F68KTsRAa/AW41UI=",
  "h/fiQAnmmuzVfu8AqygAX/zBSMoIU5ZKBYBTbwnQh1o+G6UAgQk13iyrVh4cm4qgmoSwWCQt\r\nQBNNLEXjMGeLkRQja7apDovo6ZvV56MgjwToq0jUoJJrllD59msMk3pDzjA1Irx1WjAmM0TY\r\ndDmxGRmBAJCmckey9TB4dI3TSII=",
  "fOlleCqwApxKKxrS5prIYkEAzvt7mjNz3uBjwWJzQiwKTqRokbwaFBjH99FsS3oU4H8kMCg0\r\ndPU5hQY4tyBKP2wMH9/KKRE1njvmfQdx+cBd3MzZYDXiGnlzTj4sCmWKh6FG5720F2qc3Rwq\r\noPfzNqmdVSs7NhpTMrPI3cCdrLw=",
  "iegr3OyLHlzrvqcMrn7bX8iPV+fj4HJrOj4nikQeNemQ8jbtf+eYxV9Qr5vTLaw6Srr3kGg1\r\nRFMPM3PaswjwNOns3KscYm5Pr16V3eJ0M1pYdQ1fushdyrZRWH2DHiiwGzVvgkSf1oDM1zZ+\r\n4Hksj+E5m2KD1e6+0hXqFa/PZBQ=",
  "D9qBYF3O0rRLBOSK/aOhHuZU8Z0KpWjDVTQpTibfpwkgERSuPHQSjr0SINH4ST+10mBArRFA\r\nBCcjBUdqx0pMRn56ae4FPhsbxfOKpXpkgk5XGHazYhp0A0U4k4UcDyz6uXTZE/+P/sQxW7E2\r\nlr4zOSXFWzlM93iC9YjADfdFHUE=",
  "WbMYDXR7MMxEzfe45wG44mkMc4ZN/i4kOwRfMGlAOLQggJvSgcas2h8iOmqVwPvxWyNAcJsx\r\nCDf6EEJTlOqCzGhsmbqA/xGsZ2bpmaKsiDihY2u3v3XfwK/ZtE6Xm1MlSwMZUL7GBkCWa+bZ\r\n4pYxELfoBrweIpVJ6K4aTyBiznY=",
  "jaVYMuHNZk5ZsQxUdND//0lTdnTYCGOLSOsBlrC1is1hly0c+JW8rxpvEJx3UXNi92rOWRfi\r\n8WXgY/aZGqiM3znosiLG4b2yK/zraRoRCox3SbAe6LcNxxMdKJOEu/JMGgiVgIo9Pi0uNN1i\r\nCNaRGKdYrFJWCcF58ri+bj7LUPw=",
  "c63Iqd9Ol56m/iGuoc2M4vpg0cpen/9gmOoCzBEg8jCVJHaU7W+0IDKUQaV0Umkk4tkBRJJH\r\nVpMuHhssRxN5bC5RbHXpgsBCg4rudvrBKHnHFTJgD0NEKzF7FX62vBR6DzywpSROXJ9Gephh\r\n5UN1JPqieJe5jnMfXdwNzDhSHAs=",
  "GBylBBEs5ajrsqOaAAAbDjnHtqSRvJmLq+BaQoE+YglBqQGbmdKnBPYps9L/T39XFrO6Vd1W\r\nLf/teQJoFS9CFtMJefwvbJ0OBrrNbaQe7JcibDaN7U19m8nZcbM8qGfp7JePzOekIlKwG8Rw\r\nn4mO3H55eCFWcMTtar1b7Gufr94=",
  "VN1y27NiLIDAQewpmzsJt77koUX1pb8gMCRkKOtF0YHth/O7jIGXivV3aCOnL7SouJ5uBt3l\r\nVRkZO2M15ilmGi1GV0E9KTPTTXsmyk0mAHoc49LTBSjjyvan3/DCoX/WE8dXsP+yUyHaSfeI\r\nv475iJj7Wmh1GhAHIt/syK0/7sQ=",
  "faDNxldfGUM8/rkgKV7BvRpYl05j2Qnnt2ChbvHQIMTeuaJoi4Wl3CPRkKAkzHshiFxkUsXO\r\nD87OP0nOnXdtEgO2YQGPA7n6Co/6E544UDdvDUkuM7zmfWrYAu16nqEbZKj0o5HbtajC1iIm\r\nqvgqpcSnG8ycL4Iye8lO3cGLFE8=",
  "SU3Hy1T8i7eQwntGP2ezc9ihxC1B5wp9/nDCkuwzfbSSF8QKt/ulOaGGIr0qOdzHvHMMS31M\r\nTLIqv5LluHbqquQWOjLSrE7nsL3Y1aBJDTJiHLCbH6s7HUMT1aeNwHQ1Lr6vd9i0py+73ZRB\r\nbnNkuEnjNG0uiP9vyKurZlE8TjE=",
];

let shittyDeviceSigIdx = -1;

function getShittyDeviceSig() {
  shittyDeviceSigIdx += 1;
  shittyDeviceSigIdx %= shittyDeviceSigs.length;
  return shittyDeviceSigs[shittyDeviceSigIdx];
}

const fixedDeviceId = generateUUID();

const fakeDeviceData = JSON.stringify({
  deviceSignals: {
    batteryHealth: "2",
    batteryTemperature: "272",
    deviceBatteryLevel: "100",
    deviceBatteryStatus: "5",
    deviceOrientation: "0",
  },
  deviceTags: { androidId: "eea2869e9d97c54b" },
  location: { locationProvider: "NetWork/WiFi" },
  mnoNetwork: {
    carrierName: "CC Network",
    isoCountryCode: "us",
    networkOperator: "310410",
    simOperator: "310410",
    subscriberId: "unknown",
  },
  profileFirmwareAttributes: {
    baseOS: "",
    bootloader: "bluejay-1.2-9894665",
    buildId: "TQ3A.230705.001",
    displayBuildId: "TQ3A.230705.001.2023071100",
    kernelVersion: "5.10.186-android13-4-g66f9995aa3d3",
    osName: "UNKNOWN_VERSION",
    osVersion: "13",
    radioVersion: "g5123b-116954-230511-B-10112789",
    sdkInt: "33",
  },
  profileHardwareAttributes: {
    board: "bluejay",
    cpuCount: "8",
    externalStorageState: "mounted",
    fingerprint:
      "google/bluejay/bluejay:13/TQ3A.230705.001/2023071100:user/release-keys",
    freeDiskSpace: "0",
    freeSdMemory: "63974825984",
    hardware: "bluejay",
    hardwareSerial: "unknown",
    heightPixels: "2142",
    mhs: "mipm,mhac,mhtse,mhgy,mhla,mhbt,mhgsm,mhcfl,mhcf,mhhs,mhnfc,mhar,mhbt,mhmc,mhbp,mhls,mhcr,mhgps,mhwi,mhra",
    ram: "5841559552",
    telephonyType: "gsm",
    totalDiskSpace: "1232289792",
    totalSdMemory: "118396899328",
    widthPixels: "1080",
  },
  profileModel: {
    brand: "google",
    device: "bluejay",
    isAirplaneMode: "false",
    isEmulator: "false",
    manufacturer: "Google",
    model: "Pixel 6a",
    product: "bluejay",
  },
  profileSoftwareAttributes: {
    appPackageName: "com.zellepay.zelle",
    deviceLanguage: "en-us",
    deviceTime: "1691369236",
    deviceTimezoneId: "-28800",
    packageVersion: "8.3.2",
    packageVersionCode: "1299",
  },
  secondaryIdentifiers: {
    bssid: "55:55:55:55:55:55",
    gsmCellId: "555555555",
    gsmLocationAreaCode: "55555",
    gsmPsc: "0",
    phoneNumber: "15555555555",
    ssid: "xfinitywifi",
  },
  simCard: {
    simCountryIso: "us",
    simOperatorName: "CC Network",
    simSerialNumber: "unknown",
  },
});

function fuckWithBlock(block) {
  let fuckedWith = block;
  fuckedWith = fuckedWith.replace(
    /<sharedSecret>[^<]+<\/sharedSecret>/,
    "<sharedSecret>" + generateUUID() + "</sharedSecret>",
  );
  fuckedWith = fuckedWith.replace(
    /<assocCert>[^<]+<\/assocCert>/,
    "<assocCert>" + shittyCSR + "</assocCert>",
  );
  // fuckedWith = fuckedWith.replace(
  //   /<Crypto >[^<]+<\/Crypto>/,
  //   "<Crypto >" + shittyPubkey + "</Crypto>",
  // );
  // if (fuckedWith.indexOf("<DevSig>") !== -1) {
  //   fuckedWith = fuckedWith.replace(
  //     /<DevSig>[^<]+<\/DevSig>/,
  //     "<DevSig>" + getShittyDeviceSig() + "</DevSig>",
  //   );
  // }
  // fuckedWith = fuckedWith.replace(
  //   /<DevId>[^<]+<\/DevId>/,
  //   "<DevId>" + fixedDeviceId + "</DevId>",
  // );
  fuckedWith = fuckedWith.replace(
    /<consent>[^<]+<\/consent>/,
    `<consent>2023-08-06,${generateUUID()},Electronic Service Agreement v8.3.2 - com.zellepay.zelle</consent>`,
  );
  fuckedWith = fuckedWith.replace(
    /<Hwid>[^<]+<\/Hwid>/,
    `<Hwid>2-eea2869e9d97c54b-78D59E7E-508C-477D-93AF-4D3BDE607757</Hwid>`,
  );
  fuckedWith = fuckedWith.replace(
    /<deviceData>[^<]+<\/deviceData>/,
    `<deviceData>${fakeDeviceData}</deviceData>`,
  );
  if (fuckedWith !== block) {
    console.log("older DevId:", block.match(/<DevId>[^<]+<\/DevId>/)[0]);
    console.log("newer DevId:", fuckedWith.match(/<DevId>[^<]+<\/DevId>/)[0]);
    return fuckedWith;
  }
}

// cat ~/.mitmproxy/mitmproxy-ca-cert.pem
const mitmproxyCA = `-----BEGIN CERTIFICATE-----
MIIDoTCCAomgAwIBAgIGD13BtE7AMA0GCSqGSIb3DQEBCwUAMCgxEjAQBgNVBAMM
CW1pdG1wcm94eTESMBAGA1UECgwJbWl0bXByb3h5MB4XDTIzMDcxNDE5MjY1OVoX
DTI2MDcxNTE5MjY1OVowKDESMBAGA1UEAwwJbWl0bXByb3h5MRIwEAYDVQQKDAlt
aXRtcHJveHkwggEiMA0GCSqGSIb3DQEBAQUAA4IBDwAwggEKAoIBAQDUycXoYAV0
+aLGZNU+2brRpby32+VwtMWgNRWEDriZOW6YHKLivNvGAym4EK4OwCpdoIs2FB0L
2TCUGcPU4q4ROobfZX67KV7KqsIOntNu1O3Ki1xcRQZc/StC1x72pISqk1deKQJD
UrpNz74fKgLt+i46g/ZLlahk7qQirJUtez4odgZuSw5+H50SfvgpRUgJsKbQhmAr
9drfyNs1rMM4Ng88TwO3huJyvxVuFRIFIJQpMzCJ7uL4m77djt7naJnfvfty073H
Qm7/wvEZRiptXfbfFlGdvW020SsE/ym3lQ76cwg3dYnnEQdGXt8Yh3ty5hEW2X/W
YUsZPGq2rA7jAgMBAAGjgdAwgc0wDwYDVR0TAQH/BAUwAwEB/zARBglghkgBhvhC
AQEEBAMCAgQweAYDVR0lBHEwbwYIKwYBBQUHAwEGCCsGAQUFBwMCBggrBgEFBQcD
BAYIKwYBBQUHAwgGCisGAQQBgjcCARUGCisGAQQBgjcCARYGCisGAQQBgjcKAwEG
CisGAQQBgjcKAwMGCisGAQQBgjcKAwQGCWCGSAGG+EIEATAOBgNVHQ8BAf8EBAMC
AQYwHQYDVR0OBBYEFOLI3dy0dbkA4Se4qIwGlSz8TGfMMA0GCSqGSIb3DQEBCwUA
A4IBAQA56eU25V76CFZbEjt4GGhEdVgtYBbFqqUyhZ1rDkWsK6DxanWEZafNoSLL
FPFHsGeTe3nmcpZRywxXZRFCQ+KfGOOg65nwvMpioDHiRGF8t5BEpIzUCZHxGPHy
ICD6ZCBfgkj8FJea7FT2l0Lsh7M6VmFljflJwUylPwTB2P8VRaDZl2cDCtofsWhP
aT9IoEJXSgiIw6nT74Ys82tcWu5SL0JyvxdWee9kYNnaj4T57V2HrsU66CcNyTkt
AtYkvi/Rj+JruCKJxM2VuKg72qK/Ww5klDLxi/hJTBsJ1B7UehGrgiIKMVNX24Sl
8u9m2vCZIkBPhR+13fuOLOrHTWis
-----END CERTIFICATE-----
`;

const installJavaHooks = () => {
  const CertificatePinner = Java.use("xf.g");
  CertificatePinner.b.implementation = function (hostname, callback) {
    log("[SUCCESS] disabled certificate pinning for Java code");
    return;
  };
  const OkHttpCall = Java.use("yg.m");
  OkHttpCall.h.implementation = function () {
    log("making okhttp call:", this.p);
    try {
      const rv = this.h();
      log("made okhttp call successfully");
      return rv;
    } finally {
      log("exiting okhttp call (maybe with exception)");
    }
  };
  log("[SUCCESS] installed Java hooks");
};

const installLibXFAHooks = () => {
  let certSetPtr;
  Interceptor.attach(
    Module.getExportByName("libXFA.so", "_Z14addToCertStorePcj"),
    {
      onEnter: function (args) {
        let certSet = args[0].readCString(args[1].toInt32());
        // Install custom cert at start, because the cert list also
        // contains things that are not valid certs, and the code stops
        // iterating once it hits those.
        certSet = mitmproxyCA + certSet;
        certSetPtr = Memory.allocUtf8String(certSet);
        args[0] = certSetPtr;
        args[1] = new NativePointer(certSet.length.toString());
        log("[SUCCESS] spoofed certificate authority bundle for libXFA");
      },
    },
  );
  Interceptor.attach(
    Module.getExportByName(
      "libXFA.so",
      "_ZN11DcCryptoMgr9signNonceEP11evp_pkey_stRNSt6__ndk112basic_stringIcNS2_11char_traitsIcEENS2_9allocatorIcEEEES9_",
    ),
    {
      onEnter: function (args) {
        let nonce = getStdString(args[2]);
        this.oldNoncePtr = args[2];
        this.oldNonce = nonce;
        nonce = generateUUID();
        // nonce = "7fdb823c-018b-4a2d-b784-ade14055c7e5";
        console.log("substituting nonce from", this.oldNonce, "to", nonce);
        writeStdString(this.oldNoncePtr, nonce);
      },
      onExit: function () {
        writeStdString(this.oldNoncePtr, this.oldNonce);
      },
    },
  );
  if (showCryptLogs) {
    Interceptor.attach(
      Module.getExportByName(
        "libXFA.so",
        "_ZN11DcCryptoMgr17encryptWithPublicERNSt6__ndk112basic_stringIcNS0_11char_traitsIcEENS0_9allocatorIcEEEEP6rsa_stS7_b",
      ),
      {
        onEnter: function (args) {
          log(">>> enter public key encryption");
        },
        onLeave: function () {
          log("<<< leave public key encryption");
        },
      },
    );
    Interceptor.attach(
      Module.getExportByName(
        "libXFA.so",
        "_ZN11DcCryptoMgr20encryptClientPayloadERNSt6__ndk112basic_stringIcNS0_11char_traitsIcEENS0_9allocatorIcEEEEPhS8_S7_11eCryptoType",
      ),
      {
        onEnter: function (args) {
          log(">>> enter symmetric encryption");
        },
        onLeave: function () {
          log("<<< leave symmetric encryption");
        },
      },
    );
    Interceptor.attach(
      Module.getExportByName(
        "libXFA.so",
        "_ZN11DcCryptoMgr20decryptClientPayloadEPhiS0_S0_RNSt6__ndk112basic_stringIcNS1_11char_traitsIcEENS1_9allocatorIcEEEE11eCryptoType",
      ),
      {
        onEnter: function (args) {
          log(">>> enter symmetric decryption");
        },
        onLeave: function () {
          log("<<< leave symmetric decryption");
        },
      },
    );
    for (const funcname of [
      "EVP_aes_128_cbc",
      "EVP_aes_128_gcm",
      "EVP_aes_256_cbc",
      "EVP_aes_256_gcm",
      "EVP_EncryptInit_ex",
      "EVP_EncryptUpdate",
      "RSA_public_encrypt",
      "EVP_DecryptInit_ex",
      "EVP_DecryptUpdate",
      "EVP_DigestUpdate",
      "EVP_SignFinal",
    ]) {
      Interceptor.attach(Module.getExportByName("libXFA.so", funcname), {
        onEnter: function (args) {
          if (
            (showCryptLogsBinaryToo && showCryptLogsHashToo) ||
            funcname !== "EVP_DigestUpdate"
          ) {
            log(`note: calling`, funcname);
          }
          if (
            funcname === "EVP_EncryptInit_ex" ||
            funcname === "EVP_DecryptInit_ex"
          ) {
            log(`key as follows:`, args[3].readByteArray(256 / 8));
            log(`iv as follows:`, args[4].readByteArray(128 / 8));
          } else if (funcname === "RSA_public_encrypt") {
            log(
              `cleartext session key (${args[0].toInt32()} bytes) as follows:`,
              args[1].readByteArray(args[0].toInt32()),
            );
            log(`padding mode as follows:`, args[4].toInt32());
            this.ciphertextPtr = args[2];
          } else if (funcname === "RSA_private_decrypt") {
            log(
              `ciphertext session key (${args[0].toInt32()} bytes) as follows:`,
              args[1].readByteArray(args[0].toInt32()),
            );
            log(`padding mode as follows:`, args[4].toInt32());
            this.cleartextPtr = args[2];
          } else if (
            funcname === "EVP_DecryptUpdate" ||
            funcname === "EVP_DecryptFinal_ex"
          ) {
            this.cleartextPtr = args[1];
            this.cleartextLenPtr = args[2];
            if (funcname === "EVP_DecryptUpdate") {
              this.ciphertextPtr = args[3];
              this.ciphertextLen = args[4].toInt32();
              if (showCryptLogsBinaryToo) {
                log(`--- DECRYPTING BLOCK ---`);
                log(this.ciphertextPtr.readByteArray(this.ciphertextLen));
                log(`--- ---------------- ---`);
              }
            }
          } else if (
            funcname === "EVP_EncryptUpdate" ||
            funcname === "EVP_EncryptFinal_ex"
          ) {
            this.ciphertextPtr = args[1];
            this.ciphertextLenPtr = args[2];
            if (funcname === "EVP_EncryptUpdate") {
              this.cleartextPtr = args[3];
              this.cleartextLen = args[4].toInt32();
              let fuckedWith = this.cleartextPtr.readCString(this.cleartextLen);
              const origText = fuckedWith;
              if (doFucking) {
                fuckedWith = fuckWithBlock(fuckedWith);
              }
              log(`--- ENCRYPTING BLOCK ---`);
              if (showCryptLogsBinaryToo) {
                log(this.cleartextPtr.readByteArray(this.cleartextLen));
                log(`--- ---------------- ---`);
              }
              log(this.cleartextPtr.readCString(this.cleartextLen));
              log(`--- ---------------- ---`);
              if (fuckedWith !== origText) {
                log(`note: fucking with encryption!`);
                this.cleartextPtr = Memory.allocUtf8String(fuckedWith);
                args[3] = this.cleartextPtr;
                this.cleartextLen = fuckedWith.length;
                args[4] = new NativePointer(this.cleartextLen.toString());
                log(`--- FUCKED WITH BLOCK ---`);
                if (showCryptLogsBinaryToo) {
                  log(this.cleartextPtr.readByteArray(this.cleartextLen));
                  log(`--- ---------------- ---`);
                }
                log(this.cleartextPtr.readCString(this.cleartextLen));
                log(`--- ---------------- ---`);
              }
            }
          } else if (funcname === "EVP_DigestUpdate") {
            if (showCryptLogsBinaryToo && showCryptLogsHashToo) {
              log(
                `processing data for signature (${args[0]}):`,
                args[1].readByteArray(args[2].toInt32()),
              );
            }
          } else if (funcname === "EVP_SignFinal") {
            this.cryptContext = args[0];
            this.signaturePtr = args[1];
            this.signatureLenPtr = args[2];
          }
        },
        onLeave: function () {
          if (funcname === "RSA_public_encrypt") {
            log(
              `ciphertext session key as follows:`,
              this.ciphertextPtr.readByteArray(2048 / 8),
            );
          } else if (funcname === "RSA_private_decrypt") {
            log(
              `cleartext session key as follows:`,
              this.cleartextPtr.readByteArray(2048 / 8),
            );
          } else if (
            funcname === "EVP_DecryptUpdate" ||
            funcname === "EVP_DecryptFinal_ex"
          ) {
            log(`--- DECRYPTED BLOCK  ---`);
            if (showCryptLogsBinaryToo) {
              log(
                this.cleartextPtr.readByteArray(this.cleartextLenPtr.readInt()),
              );
              log(`--- ---------------- ---`);
            }
            log(this.cleartextPtr.readCString(this.cleartextLenPtr.readInt()));
            log(`--- ---------------- ---`);
          } else if (
            funcname === "EVP_EncryptUpdate" ||
            funcname === "EVP_EncryptFinal_ex"
          ) {
            if (showCryptLogsBinaryToo) {
              log(`--- ENCRYPTED BLOCK  ---`);
              log(
                this.ciphertextPtr.readByteArray(
                  this.ciphertextLenPtr.readInt(),
                ),
              );
              log(`--- ---------------- ---`);
            }
          } else if (funcname === "EVP_SignFinal") {
            log(
              `generated signature (${this.cryptContext}):`,
              this.signaturePtr.readByteArray(
                this.signatureLenPtr.readPointer().toInt32(),
              ),
            );
          }
        },
      });
    }
  }
  log("[SUCCESS] installed libXFA hooks");
};

setTimeout(function () {
  Java.perform(function () {
    log("zelle_certhandler: START");
    if (doJavaHooks) {
      installJavaHooks();
    }
    if (Module.findBaseAddress("libXFA.so")) {
      installLibXFAHooks();
    } else {
      const System = Java.use("java.lang.System");
      const Runtime = Java.use("java.lang.Runtime");
      const VMStack = Java.use("dalvik.system.VMStack");
      System.loadLibrary.implementation = function (library) {
        Runtime.getRuntime().loadLibrary0(
          VMStack.getCallingClassLoader(),
          library,
        );
        if (library === "XFA") {
          installLibXFAHooks();
        }
      };
    }
    log("zelle_certhandler: END");
  });
}, 0);
