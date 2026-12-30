#!/usr/bin/env python3
"""Validate the ChiZMAP source or, when given an output path, build a local SPK."""

import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile

ROOT = Path(__file__).resolve().parent
PACKAGE = "PhotoMapBeta"
APP = "com.photomap.Beta"
HOOKS = (
    "preinst", "postinst", "preuninst", "postuninst",
    "preupgrade", "postupgrade", "start-stop-status",
)


def read_source():
    info = (ROOT / "INFO").read_text(encoding="utf-8")
    properties = dict(re.findall(r'^(\w+)="([^"\r\n]*)"$', info, flags=re.MULTILINE))
    expected = {"package": PACKAGE, "dsmuidir": "ui", "dsmappname": APP, "checksum": ""}
    if any(properties.get(key) != value for key, value in expected.items()):
        raise ValueError("Unexpected package identity, UI path or template checksum")
    if not re.fullmatch(r"\d+\.\d+\.\d+-\d+", properties.get("version", "")):
        raise ValueError("Invalid DSM package version")
    privilege = (ROOT / "conf" / "privilege").read_bytes()
    if json.loads(privilege) != {"defaults": {"run-as": "package"}}:
        raise ValueError("The package must use the unprivileged package account")
    config = json.loads((ROOT / "ui" / "config").read_bytes())[".url"]
    if set(config) != {APP} or config[APP]["url"] != f"/webman/3rdparty/{PACKAGE}/index.html":
        raise ValueError("DSM application entry does not match the package identity")
    files = {}
    for source in sorted((ROOT / "ui").rglob("*")):
        if source.is_symlink():
            raise ValueError(f"Unexpected UI symbolic link: {source.name}")
        if source.is_file():
            files[source.relative_to(ROOT).as_posix()] = source.read_bytes()
    for name in ("ui/index.html", "ui/local-index.js", "ui/diff-engine.js", "ui/probe.js", "ui/config"):
        if name not in files:
            raise ValueError(f"Missing required resource: {name}")
    # Ship the project terms alongside the unmodified upstream ui/LICENSE.txt.
    for notice in ("LICENSE", "NOTICE", "README.md", "docs/README.en.md"):
        files[f"ui/{notice}"] = (ROOT / notice).read_bytes()
    for lang in ("en", "zh-CN"):
        for document in ("LICENSE", "PRIVACY", "SECURITY_REVIEW", "THIRD_PARTY_NOTICES"):
            name = f"docs/{lang}/{document}.md"
            files[f"ui/{name}"] = (ROOT / name).read_bytes()
    # In the installed package the documentation root is ui/ itself.
    for name, body in files.items():
        if name.endswith(".md"):
            files[name] = body.replace(b"/ui/LICENSE.txt)", b"/LICENSE.txt)").replace(
                b"](ui/LICENSE.txt)", b"](LICENSE.txt)")
    ico = (ROOT / "PACKAGE_ICON.PNG").read_bytes()
    if ico[:8] != b"\x89PNG\r\n\x1a\n" or ico[12:24] != b"IHDR\x00\x00\x00@\x00\x00\x00@":
        raise ValueError("DSM 7 package icon must be a 64x64 PNG")
    ico256 = (ROOT / "PACKAGE_ICON_256.PNG").read_bytes()
    if ico256[:8] != b"\x89PNG\r\n\x1a\n" or ico256[12:24] != b"IHDR\x00\x00\x01\x00\x00\x00\x01\x00":
        raise ValueError("Package icon must be a 256x256 PNG")
    hooks = {f"scripts/{name}": (ROOT / "scripts" / name).read_bytes() for name in HOOKS}
    if any(body != b"#!/bin/sh\nexit 0\n" for body in hooks.values()):
        raise ValueError("Package lifecycle hooks must be no-ops")
    return info, files, ico, ico256, privilege, hooks


def make_tar(files, executables=()):
    result = io.BytesIO()
    with tarfile.open(fileobj=result, mode="w", format=tarfile.USTAR_FORMAT) as archive:
        directories = set()
        for name, body in files.items():
            parts = name.split("/")
            for depth in range(1, len(parts)):
                parent = "/".join(parts[:depth])
                if parent not in directories:
                    directory = tarfile.TarInfo(parent)
                    directory.type = tarfile.DIRTYPE
                    directory.mode = 0o755
                    archive.addfile(directory)
                    directories.add(parent)
            entry = tarfile.TarInfo(name)
            entry.size = len(body)
            entry.mode = 0o755 if name in executables else 0o644
            archive.addfile(entry, io.BytesIO(body))
    return result.getvalue()


def verify_tar(data, files, executables=()):
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:") as archive:
        members = [entry for entry in archive.getmembers() if entry.isfile()]
        if len(members) != len(files) or {entry.name for entry in members} != files.keys():
            raise ValueError("Unexpected package archive members")
        for entry in members:
            expected_mode = 0o755 if entry.name in executables else 0o644
            if archive.extractfile(entry).read() != files[entry.name] or entry.mode != expected_mode:
                raise ValueError(f"Package verification failed: {entry.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--check", action="store_true", help="Check source only")
    action.add_argument("output", nargs="?", type=Path, help="Explicit output .spk path")
    args = parser.parse_args()

    info, files, ico, ico256, privilege, hooks = read_source()
    if args.output is None:
        print(f"{PACKAGE} source layout OK.")
        return

    if args.output.suffix != ".spk":
        parser.error("output must end in .spk")
    payload = gzip.compress(make_tar(files), mtime=0)
    digest = hashlib.md5(payload, usedforsecurity=False).hexdigest()
    metadata = re.sub(r'^checksum=""$', f'checksum="{digest}"', info, flags=re.MULTILINE).encode("utf-8")
    outer = {"INFO": metadata, "package.tgz": payload, "PACKAGE_ICON.PNG": ico, "PACKAGE_ICON_256.PNG": ico256,
             "conf/privilege": privilege, **hooks}
    package = make_tar(outer, hooks)
    verify_tar(package, outer, hooks)
    verify_tar(gzip.decompress(payload), files)
    with args.output.open("xb") as output:
        output.write(package)
    print(f"Prepared and verified {args.output}")


if __name__ == "__main__":
    main()
