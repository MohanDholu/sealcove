#!/usr/bin/env bash
set -euo pipefail
temp_dir="$(mktemp -d)"
trap 'rm -rf "$temp_dir"' EXIT
npm pack --ignore-scripts --pack-destination "$temp_dir" >/dev/null
archive="$(find "$temp_dir" -name '*.tgz' -print -quit)"
for manager in npm yarn; do
  mkdir "$temp_dir/$manager"
  printf '{"name":"sealcove-consumer","version":"1.0.0","private":true,"type":"module","packageManager":"yarn@4.9.2"}\n' > "$temp_dir/$manager/package.json"
  printf 'nodeLinker: node-modules\nenableGlobalCache: false\nenableMirror: false\n' > "$temp_dir/$manager/.yarnrc.yml"
  touch "$temp_dir/$manager/yarn.lock"
  (
    cd "$temp_dir/$manager"
    if [ "$manager" = npm ]; then
      npm install --ignore-scripts --no-audit --no-fund "$archive"
    else
      corepack yarn add "sealcove@file:$archive"
    fi
    node --input-type=module -e 'import {generateKeyBytes,importKey,encryptString,decryptString} from "sealcove"; const k=await importKey(generateKeyBytes()); if(await decryptString(await encryptString("ok",k),k)!=="ok") throw Error("round trip failed"); await import("sealcove/node"); await import("sealcove/express"); await import("sealcove/fields");'
  )
done
