Commands for Zelle reverse engineering. Fetching and decompiling the
apk.

```
% adb shell pm path com.zellepay.zelle
package:/data/app/~~An3mKebYxxlLyTvoOPca2A==/com.zellepay.zelle-OWgMevU-Q_A92HZ6YE330A==/base.apk

% adb pull '/data/app/~~An3mKebYxxlLyTvoOPca2A==/com.zellepay.zelle-OWgMevU-Q_A92HZ6YE330A==/base.apk' zelle.apk
/data/app/~~An3mKebYxxlLyTvoOPca2A==/com.zellepay.zelle-OWgMevU-Q_A92HZ6YE330A==/base.apk: 1 file pulled. 31.3 MB/s (83048099 bytes in 2.534s)

% java -jar ./apktool_2.7.0.jar decode zelle.apk -o bytecode
I: Using Apktool 2.7.0 on zelle.apk
I: Loading resource table...
I: Decoding AndroidManifest.xml with resources...
I: Loading resource table from file: /home/raxod502/.local/share/apktool/framework/1.apk
I: Regular manifest package...
I: Decoding file-resources...
I: Decoding values */* XMLs...
I: Baksmaling classes.dex...
I: Baksmaling classes2.dex...
I: Copying assets and libs...
I: Copying unknown files...
I: Copying original files...
I: Copying META-INF/services directory

% strings libXFA.so > strings
% aarch64-linux-gnu-objdump -d libXFA.so > libXFA.S

% ~/files/code/reverse/zelle-app-notes/zelle_key_extractor.py ./bytecode
```

Running frida

```
% frida -U zelle -l ~/files/code/reverse/zelle-app-notes/zelle_certhandler.js 2>&1 | tee trace
```

Running wireguard server

```
% sudo wg-quick up ./zelle_wg.conf
```

Extracting JA3

```
% ~/.local/share/virtualenvs/ja3/bin/python ~/files/code/utils/ja3/python/ja3/ja3.py fullsession.pcap | jq 'reduce .[] as $req ({}; .[$req.destination_ip] += [$req.ja3]) | map_values(unique) | with_entries(select(.key == "18.213.175.225" or .key == "52.7.208.80" or .key == "34.236.32.10" or .key == "34.236.32.11" or .key == "34.214.243.10" or .key == "34.214.243.11"))'
```

JA3 signatures

```
{
  "18.213.175.225": [
    "771,49162-49172,0-23-65281-10-11-35-16-5-13,29-23-24,0"
  ],
  "34.214.243.11": [
    "771,49200-49196-49192-49188-49172-49162-165-163-161-159-107-106-105-104-57-56-55-54-136-135-134-133-49202-49198-49194-49190-49167-49157-157-61-53-132-49199-49195-49191-49187-49171-49161-164-162-160-158-103-64-63-62-51-50-49-48-154-153-152-151-69-68-67-66-49201-49197-49193-49189-49166-49156-156-60-47-150-65-7-49169-49159-49164-49154-5-4-49170-49160-22-19-16-13-49165-49155-10-255,0-11-10-35-13-15,23-25-28-27-24-26-22-14-13-11-12-9-10,0-1-2"
  ]
}
```

IP addresses

```
% dog api.zellepay.com
CNAME api.zellepay.com.       1m00s   "api1.prod.zellepay.com."
    A api1.prod.zellepay.com. 1m00s   18.213.175.225
    A api1.prod.zellepay.com. 1m00s   52.7.208.80

% dog devices.platform.earlywarning.com
CNAME devices.platform.earlywarning.com.                                      12s   "prod-devices-platform-nlb-4a69ac626222648e.elb.us-west-2.amazonaws.com."
    A prod-devices-platform-nlb-4a69ac626222648e.elb.us-west-2.amazonaws.com.  1s   34.214.243.10
    A prod-devices-platform-nlb-4a69ac626222648e.elb.us-west-2.amazonaws.com.  1s   34.214.243.11
  SOA elb.us-west-2.amazonaws.com.                                            12s A "ns-1870.awsdns-41.co.uk." "awsdns-hostmaster.amazon.com." 1 2h00m00s 15m00s 14d0h00m00s 1m00s
```

My JA3 for Python requests

```
771,4866-4867-4865-49196-49200-49195-49199-52393-52392-49188-49192-49187-49191-159-158-107-103-255,0-11-10-16-22-23-49-13-43-45-51-21,29-23-30-25-24-256-257-258-259-260,0-1-2
```

## Verifying device signatures

Example pubkey in `example.pub`

```
-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCwexCtFqvgvMZ0UfwQ/rIdm2Wj
bImpWFzjE2rREmEd9EYPTikbmDaIU5pLRJ2z6j+vagwBfQuxy8Ux7+uBODg3Tk5s
hTpExwHG3cyItaQzufE5UjuLn1HkCDVGMw8A5BQfNKBAeXs6x9uDpHMfQvk2IMYr
6C2/rUhbqPQM5lYj1wIDAQAB
-----END PUBLIC KEY-----
```

Example `<DevSig>` in `example.devsig`

```
C2l5QByT8Ph3od+VUphwCUwqsts0CJbS3SO3EBNEex0xT5jr9iFX2mPonhXWbF+rR20daG5l
Rbyk4MiVg6KdSet0y5aj1il2g6/Hvt8FW3T64/PyX+UP7VroYNdKJDpNmIhB/JbtQRFrGK/k
ajM4W/eS3Q1J8Wioc0MP+Wro0aE=
```

Example nonce in `example.nonce`

```
4e315ccd-1ceb-4117-a626-7e088eb00ee7
```

Verification

```
% cat example.devsig | tr -d '\r\n' | base64 -d > example.sig
% openssl rsautl -verify -in example.sig -inkey example.pub -pubin > example.der
% openssl asn1parse -in example.der -inform DER
    0:d=0  hl=2 l=  49 cons: SEQUENCE
    2:d=1  hl=2 l=  13 cons: SEQUENCE
    4:d=2  hl=2 l=   9 prim: OBJECT            :sha256
   15:d=2  hl=2 l=   0 prim: NULL
   17:d=1  hl=2 l=  32 prim: OCTET STRING      [HEX DUMP]:52BD40545079F0C142D119033FC4F578BF0CFB1801318A193962A422F4DBFF84
```

Check nonce hash

```
% sha256sum example.nonce | tr a-z A-Z
52BD40545079F0C142D119033FC4F578BF0CFB1801318A193962A422F4DBFF84  EXAMPLE.NONCE
```
