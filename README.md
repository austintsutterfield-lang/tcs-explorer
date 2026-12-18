# TCS Explorer · Commissioning walkthrough

**[Open the commissioning walkthrough](https://austintsutterfield-lang.github.io/tcs-explorer/commissioning/)**

On a phone, use **Overview** and **Verify** below the model, or open **Tie-in risks** where available. Expand the model to use the full screen. Pinch to zoom and drag to rotate. Tap the same control to return to the walkthrough.

Open the standalone [training file](downloads/TCS-Commissioning.html) in a browser after downloading it, or serve the source from `dist/`. Use **TCS** and **Commissioning** to switch views without losing your place. In the walkthrough, select **Commissioning** or **All stages** to browse the 16 stages grouped by phase.

The 16-stage walkthrough follows one two-CDU pod from factory testing through load bank testing. The 3D demonstrations loop automatically. Pause or resume with the playback control. With reduced motion enabled, select **Play animation** to start. Drag to orbit, choose a component below the model to zoom in, or toggle the optional numbered markers. The phase strip and **All stages** menu jump to individual stages.

- **1–3 · Pressure tests** — Inspect the blinded section during the pneumatic FAT. Watch the branch valves and end bypass open before the technician tests the installed pod from a drain. The temporary U-bends bypass the CDUs.
- **4–8 · Cleaning** — Follow chips out of the header and into the temporary skid filter. After chemical cleaning, a technician moves the full recovery tote away on a pallet jack and brings back an empty one. Rinse water picks up residual cleaner and drains into the new tote. Stage 7 automatically switches from chemical dosing and circulation to a cutaway where rust grows on the untreated surface. The final flush follows.
- **9 · Drying if the fill is delayed** — The camera moves from the connected pod into the return header as the dry gas carries moisture away. It then pulls back with the drying equipment still connected.
- **10–12 · Fill & sample** — The temporary U-bends automatically give way to permanent supply and return pipes. A small pump fills the loop from a 255-gallon PG25 tote. The camera follows the rising coolant to the high-point vent, shows the float closing the outlet and returns to the empty pod. A technician on a guarded lift draws a sample from drain DV-02 on air separator AS-01. Select **Compare results** to check the bottle ID against the report.
- **13–14 · Verification** — Both technicians remain visible. Only the technician on the highlighted circuit pumps. The teal primary test reaches the facility isolation valves. The blue secondary test covers the new CDU joints and pod. Each has its own gauge on the pump cart. The TCS leak example affects the secondary circuit. Energy valve indicators show the return to automatic control.
- **15–16 · Startup & load** — At CDU A the technician checks the profile, adjusts supply temperature and differential pressure, applies the settings and starts the unit. Four branch pairs in each row connect to one load bank. The test checks CDU cooling capacity and flow distribution under the specified load.

**See risks after tie-in** appears on eight stages with distinct examples. The pressure tests show a leaking shop weld, a field flange leak and a leaking CDU supply weld. Flushing follows loose debris. Chemical cleaning shows an oil film on heat-transfer surfaces. Fill and vent traces bubbles from an unvented high point to a cold plate. Reinstatement shows flow through an open bypass. Load bank testing shows the effect of insufficient cooling capacity. Select the back button to return to the originating stage.

The gauge readings are illustrative. The final primary and secondary tests each hold for two seconds of animation time. The approved test plan defines field pressures and hold times. Follow the installed CDU and heat exchanger manufacturers’ limits for each boundary.

The purge and storage sequence is illustrative. Apply the approved preservation plan, including gas selection, safe discharge and dryness criteria. The approved inspection and test plan, applicable piping code, equipment ratings and manufacturer's procedures govern actual work. This sequence is illustrative. Colors, relative fluid levels, timing, gauge readings and lab results are for teaching only. The tote label indicates capacity. Use the project fill volume and approved fluid specifications in the field.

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
| Return to the full pod | Select **Back** in the top left or **×** in the details panel. |
| Pause the animation | Use the playback control |

On a phone, tap **+** inside a cutaway to see the part name beside the model and its explanation in the panel. **Previous part** and **Next part** step through the internals. Tap **All parts** to return to the list.

Try **IT rack**, **Cold plate**, then **Heat path**. For the two coolant circuits, open a **CDU**, then its **plate heat exchanger**. Open **Rack leak rope** and choose **Simulate leak** to follow a drip from the hose fitting to the sensing rope and see both rack shutoffs close. The example repeats automatically. In **Minimum-flow bypass**, **Look inside** starts with reduced rack demand. Select **Normal** to see the valve close. Equipment geometry, flow markings and heat paths are illustrative.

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
3. Run the leak simulation, watch the alarm and shutoffs, and return home with Back. Inspect the CDU pumps and the two heat exchanger circuits.
4. On a Windows x64 computer with WebView2, extract into a folder with spaces and test launch, resize, pause, resume and exit while offline.

Three.js and IBM Plex Sans notices are in `dist/THREE-LICENSE.txt` and `dist/fonts/OFL.txt`. The Windows ZIP includes the Microsoft WebView2 redistribution notices in `Licenses/`.
