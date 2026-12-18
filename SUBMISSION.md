# WarmBridge | Winter Hacks
When two volunteers claim the same bundle, one shelter may end up waiting for supplies that never arrive. WarmBridge helps a winter relief depot coordinate available stock, urgent requests and delivery confirmations.

Donors add stock. Volunteers claim a matched pickup. If a shelter reduces its request from 100 blankets to 60, the app redirects 40 to the next waiting shelter while keeping the same volunteer. The board tracks each delivery separately.

The AWS template connects API Gateway to Lambda. A conditional DynamoDB write rejects stale claims and SNS sends updates to a confirmed email subscriber. The local demo uses synthetic data and file storage.

I used OpenAI ChatGPT and Codex for planning, code, testing and documentation.

## Cloud test
I deployed WarmBridge in the AWS Mumbai region with CloudFormation. I reserved 100 sample blankets for Yamuna, reduced the request to 60 and reloaded the dashboard. The two reservations persisted, with 60 for Yamuna and 40 for Kashmere Gate. After both deliveries, the board showed 100 delivered and no open runs. SNS confirmed the email subscription. All deliveries in this demonstration use synthetic data.
