# Safari and the iOS simulator — when a criterion names them

Chrome stays the engine of every devtools-verify run. Safari and the iOS simulator are used **only for a criterion whose text names them** (`in Safari`, `in the iOS app`, `on the iOS simulator`), or when the prompt asks for them. The verifier tag stays `[verify: devtools-verify]`: the hooks and `plan-check` know no other runtime tag, and the engine is a property of the criterion, not a new checker.

Both servers come with the plugin's `.mcp.json` and work on macOS only. On another OS, or when a server is missing, the criterion goes to "Could not verify" with the reason (`safari MCP not available — not macOS` / `/mcp reconnect plugin:stage-pipeline:safari`); it is never closed by the Chrome run.

Each PASS line names its engine: `` `AC-3.2` — PASS (safari 27.2), … `` or `` `AC-3.4` — PASS (ios-sim iPhone 17 / iOS 26.5, app 6.33 (1234)), … ``. A PASS with no engine on a criterion that names one counts as `not checked`.

## Safari — desktop WebKit

Tools `mcp__plugin_stage-pipeline_safari__*` (`/usr/bin/safaridriver --mcp`, Safari 27+). Load in one ToolSearch call: `create_tab`, `list_tabs`, `close_tab`, `navigate_to_url`, `wait_for_navigation`, `set_viewport_size`, `get_page_content`, `page_interactions`, `evaluate_javascript`, `browser_console_messages`, `list_network_requests`, `get_network_request`, `screenshot`.

- **Precondition.** Safari → Settings → Developer → **Allow remote automation and external agents** must be on (the user turns it on, once). A call that fails with an automation/permission error → "Could not verify" with that sentence for the user; do not retry.
- **One agent window per machine.** Safari drives one automation session at a time. A session-busy error means another Claude session holds it: "Could not verify" (`safari busy — another session`), do not wait.
- **The same procedure as Chrome**, by these tools: verify-doctor before the first navigation (same rules), `create_tab` with the stage URL, `set_viewport_size` for each width of the stage, `browser_console_messages` right after load, `get_page_content` (`textTree` with `includeRects`) instead of `take_snapshot` for uids and geometry, `page_interactions` for clicks and input (batched), `evaluate_javascript` for the geometry and style probes (`references/geometry-probe.js`, `style-probe.js` run unchanged), `list_network_requests` / `get_network_request` for `[effect]` criteria.
- **Theme.** `set_emulated_media` sets only the media type (`screen` / `print`), not `prefers-color-scheme`. Switch the theme the way the app does it (the config's `theme:` line: a class on `<html>`, a cookie), by `evaluate_javascript`, then reload.
- **Frames.** `screenshot` with `savePath: <task_dir>/<TICKET>/checks/screens/safari-<name>.png`; open every frame with Read before the report, as with Chrome.
- **Closing.** `close_tab` every tab your `create_tab` opened (its handle). Never a tab you did not open.
- **What it is not.** Desktop Safari at 393 px is not iOS: no iOS user agent, no safe-area insets, no on-screen keyboard, no native bridge. A criterion about the iOS app goes to the simulator.

## iOS simulator — the app's webview

Tools `mcp__plugin_stage-pipeline_ios-simulator__*` (`mobilebuildmcp`, workflows `simulator`, `simulator-management`, `ui-automation`). Load: `list_sims`, `session_set_defaults`, `session_show_defaults`, `boot_sim`, `open_sim`, `install_app_sim`, `launch_app_sim`, `stop_app_sim`, `set_sim_appearance`, `snapshot_ui`, `tap`, `type_text`, `swipe`, `screenshot`.

- **Preconditions** (each missing one is a "Could not verify" line with the step for the user, not a stop of the whole run):
  - a simulator runtime: `xcrun simctl list runtimes` shows an iOS line (none → `xcodebuild -downloadPlatform iOS`, about 8 GB);
  - a simulator build of the app (`.app` for `iphonesimulator`): the path comes from the prompt or the config line `- ios_app: <path>` in `## Checkers`. A repo that cannot build the app locally takes it from its CI artifact (the config says from where). No `.app` → stop the simulator part here;
  - **what the webview loads.** The app opens the URL compiled into it (a stand), not the dev server. A check of local code needs a build that points at the dev URL; otherwise the run checks the stand, and the criterion is closed only for what is deployed there (say which stand in the PASS line).
- **Steps.** `list_sims` → pick one iPhone (prefer a booted one) → `session_set_defaults` with its id → `boot_sim` and `open_sim` if it was shut down (note that you booted it) → `install_app_sim` with the `.app` → `launch_app_sim` (its answer names the runtime log file) → reach the screen by the user path (`snapshot_ui`, then `tap` by its `elementRef`), or by a deep link from the prompt: `xcrun simctl openurl booted '<link>'` in Bash → `screenshot` → `set_sim_appearance` `dark` / `light` for the theme criteria.
- **What it sees.** The native layer: the screen as pixels, the accessibility tree, taps and gestures, the app's runtime log. It shows the safe area, the native header over the webview, the keyboard, and whether a bridge call opened a native screen.
- **What it does not see.** The DOM, the JS console and the network of the WKWebView. A criterion about those is checked in Chrome at the webview width, or goes to "Could not verify" with the manual route: a Debug build with `isInspectable`, Safari → Develop → Simulator → the page → Web Inspector. Do not read DOM facts off a screenshot.
- **Frames.** `screenshot` with `returnFormat: path`, then copy the file to `<task_dir>/<TICKET>/checks/screens/ios-<name>.png` and open it with Read. One frame per state; the accessibility tree from `snapshot_ui` is the measurement, not the picture.
- **Closing.** `stop_app_sim` for the app you launched. A simulator you booted: `xcrun simctl shutdown <udid>` (it holds 1–2 GB of memory). A simulator that was already booted is not yours: leave it running. Do not `erase_sims`.

## Report

No new report lines. The engine goes on each PASS line (above); a criterion not run on its engine goes to "Could not verify" with the reason. Screenshots of other engines are named `safari-…` / `ios-…`, so the orchestrator can tell them from the Chrome frames.
