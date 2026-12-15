"""Build the portable Windows x64 distribution from the checked-in model."""
from hashlib import sha256
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from urllib.request import urlopen
from zipfile import ZIP_DEFLATED, ZipFile
import argparse
import io

root = Path(__file__).resolve().parents[1]
build = root / "build"
sdk_version = "1.0.2903.40"
sdk_sha = "ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74"
sdk_url = ("https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/"
           f"{sdk_version}/microsoft.web.webview2.{sdk_version}.nupkg")

def build_windows():
    args = argparse.ArgumentParser()
    args.add_argument("--zig", default="zig", help="Zig 0.14.1 executable")
    args.add_argument("--sdk", type=Path, help="Local copy of the pinned WebView2 NuGet package")
    options = args.parse_args()
    compiler = str(Path(options.zig).resolve()) if Path(options.zig).is_file() else options.zig
    run(["node", "scripts/test.mjs"], cwd=root, check=True)
    if options.sdk:
        data = options.sdk.read_bytes()
    else:
        with urlopen(sdk_url, timeout=90) as resource:
            data = resource.read()
    if sha256(data).hexdigest() != sdk_sha:
        raise RuntimeError("Unexpected WebView2 package digest")

    exe = build / "TCS-Explorer.exe"
    with TemporaryDirectory() as cache, ZipFile(io.BytesIO(data)) as sdk:
        header = Path(cache) / "WebView2.h"
        header.write_bytes(sdk.read("build/native/include/WebView2.h"))
        run([compiler, "build-exe", "-target", "x86_64-windows-gnu", "-O", "ReleaseSmall",
             "-lc", "-luser32", "-lole32", "-lshell32", "-lshlwapi", "-luuid",
             "--subsystem", "windows", "-I" + cache, "-I.", "windows.c", "app.rc",
             "-femit-bin=" + str(exe)], cwd=root / "desktop", check=True)
        if exe.read_bytes()[:2] != b"MZ":
            raise RuntimeError("Windows executable missing")
        output = build / "TCS-Explorer-Windows-x64.zip"
        with ZipFile(output,"w",ZIP_DEFLATED,compresslevel=9) as package:
            package.write(exe, exe.name)
            package.write(build / "TCS-Explorer.html","TCS-Explorer.html")
            package.writestr("WebView2Loader.dll",sdk.read("build/native/x64/WebView2Loader.dll"))
            package.writestr("START-HERE.txt",(root / "desktop/START-HERE.txt").read_text(encoding="utf-8").replace("\n","\r\n"))
            for name in ("LICENSE.txt","NOTICE.txt"):
                package.writestr("Licenses/WebView2-"+name,sdk.read(name))
            package.write(root / "dist/THREE-LICENSE.txt","Licenses/Three.js.txt")
            package.write(root / "dist/fonts/OFL.txt","Licenses/IBM-Plex-OFL.txt")
        with ZipFile(output) as package:
            if package.testzip() is not None:
                raise RuntimeError("Archive integrity check failed")
        print(output,sha256(output.read_bytes()).hexdigest())

if __name__ == "__main__":
    build_windows()
