# TCS Explorer · Commissioning walkthrough

Open the standalone [training file](downloads/TCS-Commissioning.html) in a browser after downloading it, or serve the source from `dist/`. This branch opens in **Commissioning**. Select **Equipment** for the original interactive TCS model and **Commissioning** to return to the same stage.

The 12 stages use the Explorer’s two-CDU, eight-rack pod. A factory pneumatic test on a blinded header segment leads into a field hydrostatic test with temporary U-bends above the disconnected CDUs. The skid circulates through the branches, far-end loop and bypasses for flushing and treatment. Watch the recovery and dosing cycle, compare stainless pipe surfaces, and follow a branch sample through review. The final stages replace the U-bends with permanent pipes, show filling and venting, and identify the separate primary and secondary test boundaries.

- Select a numbered badge or its matching name to zoom in. Select the name again or choose **Fit to view** to return.
- Drag to orbit. Use the arrows or the stage menu to navigate. Use replay to repeat a demonstration.
- Choose **U-bend**, **Changeover** or **Connected** in stage 10. Stage 12 starts at the primary isolation valves on the facility headers. Switch to **Secondary** to review the TCS joints.
- The 70 psig pneumatic and 90 psig TCS examples are editable. The facility target, all hold durations and chemical parameters start unset. Lab and witness records are fictional and stay in this session.

The approved inspection and test plan, applicable piping code, equipment ratings and manufacturer's procedures govern actual work. The simulation illustrates one project sequence. The pressure traces, time scale, fluid colors and enlarged surface film are illustrative. Simulation assumptions and references are available in the guide.

Run `npm test` to rebuild `build/TCS-Explorer.html` and check the modules and engineering examples. The original release instructions below describe the base Explorer.

---

# TCS Explorer

An interactive 3D model of a technology cooling system. Follow coolant from two CDUs to eight racks and back. Open equipment to inspect the flow paths, isolate a rack in the demonstration, or separate a processor and cold plate to see how heat enters the coolant.

**[Open the interactive 3D model](https://austintsutterfield-lang.github.io/tcs-explorer/)**

Select **+** to see what a component does and why it matters. Select **Look inside** or press **+** again to open it. Try an IT rack, open a cold plate, then choose **Heat path** to separate the layers.

Inside either CDU, select a pump, strainer, heat exchanger, control panel or variable frequency drive. On the drive, compare the amber three-phase input with the blue motor output as the green speed request changes.

## Downloads

| File | How to open it |
| --- | --- |
| [Windows x64 ZIP](downloads/TCS-Explorer-Windows-x64.zip?raw=1) | Extract all files, then open `TCS-Explorer.exe`. Keep the HTML file and loader DLL in the same folder. |
| [Offline HTML](downloads/TCS-Explorer.html?raw=1) | Save the file and open it in a current version of Edge or Chrome. |

Both downloads include the full interactive model. The Windows app uses the Microsoft Edge WebView2 Runtime. [Check file hashes](downloads/SHA256SUMS.txt).

The Windows build is portable and unsigned. Use the HTML version if company policy restricts executables. These are standalone copies. Anyone with the files can open the model, and hosted changes require a new download.

## Controls

| Action | Control |
| --- | --- |
| Orbit, zoom and pan with a mouse | Drag, scroll, Shift-drag |
| Orbit, zoom and pan on touchscreens | Drag with one finger, pinch, drag with two fingers |
| Inspect equipment | Select it, use **+** or open the Parts menu |
| Open a cutaway | Choose **Look inside** or select the same **+** again |
| Step through components | Previous and Next, or left and right arrow keys |
| Go back one level | Select **Back** in the top left. From an internal part, this returns to the whole cutaway. |
| Return to the system | Select **×** in the details panel. |
| Pause the animation | Use the playback control |

On a phone, tap **+** inside a cutaway to see the part name beside the model and its explanation in the panel. **Previous part** and **Next part** step through the internals. Tap **All parts** to return to the list.

Try **IT rack**, **Cold plate**, then **Heat path**. For the two coolant circuits, open a **CDU**, then its **plate heat exchanger**. Rack isolation is a manually selected example. Equipment geometry, flow markings and heat paths are illustrative.

## Build from source

The editable web project lives in `dist/`. Its modules use native ES imports with a local copy of Three.js. To inspect it as a site, serve that directory with a static HTTP server. For example, run `python -m http.server 8080 --bind 127.0.0.1 --directory dist` and open http://127.0.0.1:8080/.

### Single-file HTML

Use Node.js 20 or newer. No npm installation is needed.

```sh
node scripts/test.mjs
```

This creates `build/TCS-Explorer.html` and checks that the embedded modules, fonts and third-party notices match the source. It also checks the cutaway definitions and interactive component markers.

GitHub Pages serves `docs/index.html` from `main`. To refresh the site, copy the tested `build/TCS-Explorer.html` to `docs/index.html` and commit the updated file.

### Windows x64

Use Node.js 20+, Python 3.10+ and Zig 0.14.1. The same build command works from a Linux development machine or Windows.

```sh
python scripts/windows.py
```

The script downloads the pinned Microsoft WebView2 SDK from NuGet, verifies its SHA-256, builds the Windows application and creates `build/TCS-Explorer-Windows-x64.zip`. To supply a local package and compiler, pass `--sdk path/to/microsoft.web.webview2.1.0.2903.40.nupkg --zig path/to/zig`.

The desktop host loads a local file using WebView2. It runs as the current user and stores WebView2 profile data in `%LOCALAPPDATA%\TCS Explorer\WebView2`. The app has no telemetry, server, account or embedded credentials.

## Before a release

1. Check normal and reduced-motion playback on the full loop.
2. Inspect the cold plate inside a rack, switch to Heat path and return to the same rack.
3. Try a rack isolation and reset. Inspect the CDU pumps and the two heat exchanger circuits.
4. On a Windows x64 computer with WebView2, extract into a folder with spaces and test launch, resize, pause, resume and exit while offline.

Three.js and IBM Plex Sans notices are in `dist/THREE-LICENSE.txt` and `dist/fonts/OFL.txt`. The Windows ZIP includes the Microsoft WebView2 redistribution notices in `Licenses/`.
