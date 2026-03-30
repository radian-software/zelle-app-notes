#!/usr/bin/python3

import argparse
import base64
import pathlib
import re

import cryptography.hazmat.primitives.ciphers as crypto_ciphers
import cryptography.hazmat.primitives.ciphers.algorithms as crypto_algs
import cryptography.hazmat.primitives.ciphers.modes as crypto_modes
import cryptography.hazmat.primitives.padding as crypto_padding
import yaml

parser = argparse.ArgumentParser()
parser.add_argument("directory")

args = parser.parse_args()
directory = pathlib.Path(args.directory)
assert directory.is_dir()


with open(directory / "apktool.yml") as f:
    obj = yaml.safe_load(re.sub("(?m)^!!.*\n", "", f.read()))
    app_version = obj["versionInfo"]["versionName"]
    app_version_code = obj["versionInfo"]["versionCode"]


def walk_directory(directory):
    yield directory
    if directory.is_dir():
        for entry in directory.iterdir():
            yield from walk_directory(entry)


important_filenames = {"BuildConfigEncrypted.java", "CipherUtils.java"}
important_file_contents = {}


for node in walk_directory(directory):
    if node.is_file() and node.name.endswith(".smali"):
        with open(node) as f:
            for line in f:
                if line.startswith(".source"):
                    match = re.match(r'\.source "([^"]*)"', line)
                    assert match, line
                    filename = match.group(1)
                    if filename in important_filenames:
                        f.seek(0)
                        important_file_contents[filename] = f.read()
                    break

for filename in important_filenames:
    assert filename in important_file_contents, filename


match = re.search(
    r'(?m)^\.field private static final a:Ljava/lang/String; = "([^"]+)"$',
    important_file_contents["CipherUtils.java"],
)
assert match
private_key = match.group(1)


secrets = re.findall(
    r'(?m)^    const-string v0, "([^"]+)"',
    important_file_contents["BuildConfigEncrypted.java"],
)
assert len(secrets) == 4, secrets


def decrypt_aes(ciphertext, iv, private_key):
    ciphertext = base64.b64decode(ciphertext)
    cipher = crypto_ciphers.Cipher(
        crypto_algs.AES(base64.b64decode(private_key)),
        crypto_modes.CBC(base64.b64decode(iv)),
    )
    decryptor = cipher.decryptor()
    decrypted_data = decryptor.update(ciphertext) + decryptor.finalize()
    unpadder = crypto_padding.PKCS7(crypto_algs.AES.block_size).unpadder()
    unpadded_data = unpadder.update(decrypted_data) + unpadder.finalize()
    return unpadded_data.decode()


def decrypt_secret(secret):
    iv, ciphertext = secret.split("]")
    return decrypt_aes(ciphertext, iv, private_key)


api_password, api_username, _, sdk_unlock_key = map(decrypt_secret, secrets)

print("app_version:", app_version)
print("app_version_code:", app_version_code)
print("api_username:", api_username)
print("api_password:", api_password)
print("sdk_unlock_key:", sdk_unlock_key)
