const fs=require('node:fs')
const code=fs.readFileSync('engine.cjs','utf8').split('module.exports')[0]+
'\nconst page='+JSON.stringify(fs.readFileSync('index.html','utf8'))+'\n'+
`const {DynamoDBClient,GetItemCommand,PutItemCommand}=require('@aws-sdk/client-dynamodb')
const db=new DynamoDBClient({})
exports.handler=async e=>{
 const headers={'cache-control':'no-store','content-type':'application/json'}
 if(e.headers.authorization!=='Basic '+Buffer.from('demo:'+process.env.PASS).toString('base64'))return {statusCode:401,headers:{'www-authenticate':'Basic realm="WarmBridge"'},body:'Sign in'}
 if(e.rawPath==='/')return {statusCode:200,headers:{...headers,'content-type':'text/html; charset=utf-8'},body:page}
 const TableName=process.env.TABLE, Key={pk:{S:'board'}}
 try{
 const {Item}=await db.send(new GetItemCommand({TableName,Key,ConsistentRead:true}))
 let s=Item?JSON.parse(Item.data.S):seed()
 if(e.requestContext.http.method==='POST'){
 if(e.headers['content-type']!=='application/json'||e.body.length>4096)throw Error()
 const before=s.version
 s=change(s,JSON.parse(e.body))
 await db.send(new PutItemCommand({TableName,Item:{...Key,data:{S:JSON.stringify(s)},rev:{N:String(s.version)}},ConditionExpression:Item?'rev = :v':'attribute_not_exists(pk)',...(Item?{ExpressionAttributeValues:{':v':{N:String(before)}}}:{})}))
 }
 return {statusCode:200,headers,body:JSON.stringify({...s,plan:plan(s),items})}
 }catch{return {statusCode:409,headers,body:JSON.stringify({error:'Update failed. Refresh and check the board.'})}}
}`
const ref=Ref=>({Ref}),arn=x=>({'Fn::GetAtt':[x,'Arn']}),resource=(Type,Properties)=>({Type:'AWS::'+Type,Properties})
const template={Parameters:{Password:{Type:'String',NoEcho:true,MinLength:16,AllowedPattern:'[A-Za-z0-9]{16,64}'}},Resources:{
 Board:resource('DynamoDB::Table',{BillingMode:'PAY_PER_REQUEST',AttributeDefinitions:[{AttributeName:'pk',AttributeType:'S'}],KeySchema:[{AttributeName:'pk',KeyType:'HASH'}]}),
 Role:resource('IAM::Role',{AssumeRolePolicyDocument:{Version:'2012-10-17',Statement:[{Effect:'Allow',Principal:{Service:'lambda.amazonaws.com'},Action:'sts:AssumeRole'}]},Policies:[{PolicyName:'BoardAccess',PolicyDocument:{Version:'2012-10-17',Statement:[{Effect:'Allow',Action:['dynamodb:GetItem','dynamodb:PutItem'],Resource:arn('Board')}]}}]}),
 App:resource('Lambda::Function',{Runtime:'nodejs22.x',Handler:'index.handler',Timeout:12,Role:arn('Role'),Environment:{Variables:{TABLE:ref('Board'),PASS:ref('Password')}},Code:{ZipFile:code}}),
 Api:resource('ApiGatewayV2::Api',{ProtocolType:'HTTP',Name:'WarmBridge',Target:arn('App')}),
 Invoke:resource('Lambda::Permission',{Action:'lambda:InvokeFunction',FunctionName:ref('App'),Principal:'apigateway.amazonaws.com',SourceArn:{'Fn::Join':['',['arn:aws:execute-api:',ref('AWS::Region'),':',ref('AWS::AccountId'),':',ref('Api'),'/*']]}})
},Outputs:{Dashboard:{Value:{'Fn::GetAtt':['Api','ApiEndpoint']}}}}
new Function(code)
fs.writeFileSync('warmbridge.json',JSON.stringify(template,null,2))
