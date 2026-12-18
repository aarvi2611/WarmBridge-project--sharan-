const fs=require('node:fs')
const auth="\nconst permissions={coordinator:['reset','donate','request','revise','claim','cancel','deliver'],donor:['donate'],volunteer:['claim','cancel','deliver'],shelter:['request','revise']}\nfunction identify(headers,accounts){\n const role=headers['x-role']\n return Object.hasOwn(permissions,role)&&accounts[role]&&headers['x-pass']===accounts[role]?role:null\n}\nfunction authorize(role,a){\n if(!permissions[role].includes(a.type))throw Error('Permission denied')\n if(role==='volunteer')a.name='Volunteer 01'\n}\n"
const code=auth+fs.readFileSync('engine.cjs','utf8').split('module.exports')[0]+
'\nconst page='+JSON.stringify(fs.readFileSync('index.html','utf8').replace(/<!--local-->[\s\S]*?<!--end-->/,''))+'\n'+
`const {DynamoDBClient,GetItemCommand,PutItemCommand}=require('@aws-sdk/client-dynamodb')
const db=new DynamoDBClient({})
exports.handler=async e=>{
 const headers={'cache-control':'no-store','content-type':'application/json'}
 if(e.rawPath==='/')return {statusCode:200,headers:{...headers,'content-type':'text/html; charset=utf-8'},body:page}
 const role=identify(e.headers,process.env)
 if(!role)return {statusCode:401,headers,body:JSON.stringify({error:'Check account and password'})}
 const TableName=process.env.TABLE, Key={pk:{S:'board'}}
 try{
 const {Item}=await db.send(new GetItemCommand({TableName,Key,ConsistentRead:true}))
 let s=Item?JSON.parse(Item.data.S):seed()
 if(e.requestContext.http.method==='POST'){
 if(e.headers['content-type']!=='application/json'||e.body.length>4096)throw Error()
 const before=s.version
 const a=JSON.parse(e.body);authorize(role,a);s=change(s,a)
 await db.send(new PutItemCommand({TableName,Item:{...Key,data:{S:JSON.stringify(s)},rev:{N:String(s.version)}},ConditionExpression:Item?'rev = :v':'attribute_not_exists(pk)',...(Item?{ExpressionAttributeValues:{':v':{N:String(before)}}}:{})}))
 try{
 const {SNSClient,PublishCommand}=require('@aws-sdk/client-sns')
 await new SNSClient({}).send(new PublishCommand({TopicArn:process.env.TOPIC,Subject:'WarmBridge dispatch update',Message:s.log[0]||'Board reset'}))
 }catch{headers['x-email']='failed'}
 }
 return {statusCode:200,headers,body:JSON.stringify({...s,plan:plan(s),items})}
 }catch{return {statusCode:409,headers,body:JSON.stringify({error:'Update failed. Refresh and check the board.'})}}
}`
const ref=Ref=>({Ref}),arn=x=>({'Fn::GetAtt':[x,'Arn']}),resource=(Type,Properties)=>({Type:'AWS::'+Type,Properties})
const roles=['coordinator','donor','volunteer','shelter']
const template={Parameters:{Email:{Type:'String'},...Object.fromEntries(roles.map(r=>[r,{Type:'String',NoEcho:true,AllowedPattern:'[A-Za-z0-9]{16,64}'}]))},Resources:{
 Alerts:resource('SNS::Topic',{Subscription:[{Protocol:'email',Endpoint:ref('Email')}]}),
 Board:resource('DynamoDB::Table',{BillingMode:'PAY_PER_REQUEST',AttributeDefinitions:[{AttributeName:'pk',AttributeType:'S'}],KeySchema:[{AttributeName:'pk',KeyType:'HASH'}]}),
 Role:resource('IAM::Role',{AssumeRolePolicyDocument:{Version:'2012-10-17',Statement:[{Effect:'Allow',Principal:{Service:'lambda.amazonaws.com'},Action:'sts:AssumeRole'}]},Policies:[{PolicyName:'BoardAccess',PolicyDocument:{Version:'2012-10-17',Statement:[{Effect:'Allow',Action:['dynamodb:GetItem','dynamodb:PutItem'],Resource:arn('Board')},{Effect:'Allow',Action:'sns:Publish',Resource:ref('Alerts')}]}}]}),
 App:resource('Lambda::Function',{Runtime:'nodejs22.x',Handler:'index.handler',Timeout:12,Role:arn('Role'),Environment:{Variables:{TABLE:ref('Board'),TOPIC:ref('Alerts'),...Object.fromEntries(roles.map(r=>[r,ref(r)]))}},Code:{ZipFile:code}}),
 Api:resource('ApiGatewayV2::Api',{ProtocolType:'HTTP',Name:'WarmBridge',Target:arn('App')}),
 Invoke:resource('Lambda::Permission',{Action:'lambda:InvokeFunction',FunctionName:ref('App'),Principal:'apigateway.amazonaws.com',SourceArn:{'Fn::Join':['',['arn:aws:execute-api:',ref('AWS::Region'),':',ref('AWS::AccountId'),':',ref('Api'),'/*']]}})
},Outputs:{Dashboard:{Value:{'Fn::GetAtt':['Api','ApiEndpoint']}}}}
new Function(code)
fs.writeFileSync('warmbridge.json',JSON.stringify(template,null,2))
