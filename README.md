# WarmBridge
Winter Hacks solo prototype. A coordinator can allocate winter supplies from one Delhi depot. All names and quantities are synthetic. Use sample data only.

## Run
With Node.js 22 or newer, double-click Start.cmd or run node server.cjs and open http://127.0.0.1:4174. Use the demo passwords displayed on the local login page. Choose Coordinator for the full workflow. Stop with Ctrl+C. Local state persists in .state.json. No npm install required. Run node test.cjs for engine checks.

## Demo
1. Reset the sample board. In two tabs click Claim 100 and enter different volunteer names before saving either.
2. Save both. The first reservation succeeds. The second sees a version conflict. Refreshes happen every 3.5 seconds.
3. Edit Yamuna's remaining need to 60. The same volunteer now has two stops for 60 and 40. Confirm both deliveries. The delivered total reaches 100.
4. Add a request for sweaters and donate matching supplies to show the queue changing.

Urgent requests come first, then creation order. Existing reservations stay in place until revised or released. A reduction redirects spare units to outstanding requests for the same item and returns any excess to the depot. Release means the goods are available at the depot again. Each write requires the displayed board version. This can reject unrelated simultaneous edits. The single board is intended for small demos only.

## AWS deployment checklist
Run node build.cjs after edits. In AWS CloudFormation choose Create stack, upload warmbridge.json, supply your test email and four distinct random 24-character alphanumeric passwords and acknowledge IAM role creation. Review charges before creating. After CREATE_COMPLETE open Outputs → Dashboard and confirm the SNS subscription by email and sign in with the selected role password. Never publish the password or record it in your video. Only coordinators can reset the board. Role passwords are stored in Lambda configuration. The public endpoint can incur charges even on rejected requests. Delete the stack after testing to remove resources and data.

API Gateway HTTP API → Lambda → DynamoDB. The generated Lambda serves the page and checks the password. DynamoDB conditional writes enforce the revision check across Lambda instances. Repeat the two-tab demo on AWS and show the DynamoDB board revision in the video. Verify cloud behavior before claiming deployment.

## Credits and limits
OpenAI ChatGPT and Codex assisted with planning, implementation, tests and documentation. Based on the WeMakeDevs Blanket Run prompt. Uses Node.js and the Lambda runtime AWS SDK for JavaScript v3 (Apache-2.0). No third-party frontend assets. Shared demo access only. One shared account per role. All roles can read the board. Passwords stay in tab session storage until sign-out. The interactive diagram shows three synthetic stops. Local email previews go to stdout. Cloud SNS publishes after writes without retries at the application level.

