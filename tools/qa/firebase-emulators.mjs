// Only disposable emulator data. Never accept a project, host or credential from a caller.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const project = "demo-scholyn";
assert.equal(process.env.GCLOUD_PROJECT, project);
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
const auth = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:";
const db = "http://127.0.0.1:8080/v1/projects/demo-scholyn/databases/(default)/documents/";
let checks = 0;
async function request(label, url, expected, method, body, token) {
  const response = await fetch(url, {
    method, redirect: "error", signal: AbortSignal.timeout(20000),
    headers: {"content-type":"application/json", ...(token ? {authorization:"Bearer "+token} : {})},
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  assert.equal(response.status, expected, label+" returned "+response.status+" "+(data.error?.status || ""));
  if (expected===403) assert.equal(data.error.status,"PERMISSION_DENIED");
  console.log("PASS",label);
  checks++;
  return data;
}
const account = (action, identity, expected=200) => request(action,auth+action+"?key=demo",
  expected,"POST",{...identity,returnSecureToken:true});
const patch = (label,path,fields,token,expected=200) =>
  request(label,db+path,expected,"PATCH",{fields},token);
const read = (label,path,token,expected=200)=>request(label,db+path,expected,"GET",null,token);
const user = () => ({email:randomUUID()+"@example.invalid",password:randomUUID()});
const strings = data => Object.fromEntries(Object.entries(data).map(([key,stringValue])=>[key,{stringValue}]));
const school = user();
const registered = await account("signUp",school);
await account("signInWithPassword",{...school,password:randomUUID()},400);
const {localId:uid,idToken:token} = await account("signInWithPassword",school);
assert.equal(uid,registered.localId);
assert.ok(token);
const schoolData = strings({uid,email:school.email,displayName:"Demo school",role:"school",
  accountStatus:"pending_approval",approvalStatus:"pending_approval",subscriptionStatus:"inactive",
  schoolName:"Demo school",schoolCode:"",board:"CBSE",contactPerson:"Test school representative"});
const profile = "users/"+uid;
await patch("school registration",profile,schoolData,token);
await patch("school role profile","schoolProfiles/"+uid,schoolData,token);
await patch("school updates own city",profile,{...schoolData,...strings({city:"Noida"})},token);
assert.equal((await read("school reloads saved profile",profile,token)).fields.city.stringValue,"Noida");
await patch("school cannot approve itself",profile,{...schoolData,...strings({approvalStatus:"approved"})},token,403);
await read("signed-out profile access denied",profile,null,403);
await read("school has no admin access","adminProfiles/"+uid,token,403);
const privateDemo = "privateSchoolDemo/active";
await patch("seed private demo through emulator administrator", privateDemo, {
  ...strings({document:"<!doctype html><p>Fictional test package only</p>"}), version:{integerValue:"1"}
},"owner");
await read("signed-out users cannot read private demo",privateDemo,null,403);
await read("school accounts cannot read private demo",privateDemo,token,403);
await patch("school accounts cannot replace private demo",privateDemo,schoolData,token,403);
const student = user();
const {localId:sid,idToken:other} = await account("signUp",student);
assert.notEqual(uid,sid);
await read("another account cannot read school",profile,other,403);
await patch("another account cannot edit school",profile,schoolData,other,403);
const pendingCode = "SCH-"+randomUUID().replaceAll("-", "").slice(0,8).toUpperCase();
const pendingPath = "schoolCodes/"+pendingCode;
const zero = {integerValue:"0"};
await patch("school reserves a pending code without reading it",pendingPath,{
  ...strings({code:pendingCode,schoolUid:uid,schoolName:"Demo school",normalizedSchoolName:"demo school",
    approvalStatus:"pending_approval",subscriptionStatus:"inactive",lastSeatMutationMemberUid:""}),
  active:{booleanValue:false},studentSeatLimit:zero,counselorSeatLimit:zero,
  studentSeatsUsed:zero,counselorSeatsUsed:zero
},token);
await patch("school links its own reserved code",profile,
  {...schoolData,...strings({city:"Noida",schoolCode:pendingCode})},token);
await patch("school role profile links reserved code","schoolProfiles/"+uid,
  {...schoolData,...strings({schoolCode:pendingCode})},token);
const reserved = await read("applicant can review their own pending school",pendingPath,token);
assert.equal(reserved.fields.active.booleanValue,false);
assert.equal(reserved.fields.approvalStatus.stringValue,"pending_approval");
await read("pending school is not available for student enrolment",pendingPath,other,403);

const code = "TEST"+sid.slice(0,8);
const fields = {...strings({uid:sid,email:student.email,displayName:"Demo learner",role:"student",
  schoolCode:code,schoolUid:uid,associatedSchoolName:"Demo school",accountStatus:"pending_email_verification",
  schoolLinkStatus:"pending_school_approval"}),mobileVerified:{booleanValue:false}};
await patch("unknown school rejected","users/"+sid,fields,other,403);
// Seed only the school-code fixture with the local emulator's administrative token.
await patch("seed active test school","schoolCodes/"+code,{...strings({schoolUid:uid,schoolName:"Demo school",
  approvalStatus:"approved",subscriptionStatus:"trial"}),active:{booleanValue:true},
  subscriptionEndsAt:{timestampValue:new Date(Date.now()+86400000).toISOString()}},"owner");
await patch("student registration","users/"+sid,fields,other);
await patch("student profile","studentProfiles/"+sid,fields,other);
await patch("save career","users/"+sid,{...fields,savedCareers:{arrayValue:{values:[{stringValue:"economist"}]}}},other);
const session = await account("signInWithPassword",student);
const saved=await read("restore saved career after sign-in","users/"+sid,session.idToken);
assert.equal(saved.fields.savedCareers.arrayValue.values[0].stringValue,"economist");
await patch("unapproved account cannot write private dashboard","dashboardStores/"+sid,strings({ownerUid:sid}),other,403);
await read("unlinked school cannot view student profile","studentProfiles/"+sid,token,403);
const activated = {
  ...saved.fields,
  ...strings({accountStatus:"active",status:"active"}),
  emailVerified:{booleanValue:true}
};
await patch("email verification cannot be self-declared", "users/"+sid, activated, session.idToken, 403);
await account("sendOobCode", {requestType:"VERIFY_EMAIL",idToken:session.idToken});
const codes = await request("read emulator email verification message",
  "http://127.0.0.1:9099/emulator/v1/projects/demo-scholyn/oobCodes",200,"GET");
const verification = codes.oobCodes.find(record=>record.email===student.email);
assert.ok(verification?.oobCode);
await account("update",{oobCode:verification.oobCode});
const verified = await account("signInWithPassword",student);
const activationFields = {...strings({accountStatus:"active",status:"active"}),emailVerified:{booleanValue:true}};
await request("verified email activates both student records atomically",db.slice(0,-1)+":commit",200,"POST",{
  writes:["users/","studentProfiles/"].map(collection=>({
    update:{name:"projects/demo-scholyn/databases/(default)/documents/"+collection+sid,fields:activationFields},
    updateMask:{fieldPaths:Object.keys(activationFields)},
    currentDocument:{exists:true}
  }))
},verified.idToken);
const activeAccount = await read("verified student preserves existing saved careers","users/"+sid,verified.idToken);
assert.equal(activeAccount.fields.emailVerified.booleanValue,true);
assert.equal(activeAccount.fields.savedCareers.arrayValue.values[0].stringValue,"economist");
const activeProfile = await read("verified private profile has matching activation","studentProfiles/"+sid,verified.idToken);
assert.equal(activeProfile.fields.accountStatus.stringValue,"active");
assert.equal(activeProfile.fields.emailVerified.booleanValue,true);
assert.equal(activeProfile.fields.savedCareers,undefined);
await patch("email verification alone cannot grant school data access",
  "dashboardStores/"+sid,strings({ownerUid:sid}),verified.idToken,403);
const guideIdentity = user();
const guideAccount = await account("signUp", guideIdentity);
const guidePath = "careerGuideProfiles/" + guideAccount.localId;
const guideValues = strings({name:"Demo Learner",classLevel:"10",mobile:"+916000000000"});
const commitGuide = (label,path,fields,token,expected=200) => request(label,
  db.slice(0, -1) + ":commit", expected, "POST", {writes:[{
    update:{name:"projects/"+project+"/databases/(default)/documents/"+path,fields},
    updateTransforms:[{fieldPath:"createdAt",setToServerValue:"REQUEST_TIME"}]
  }]},token);
await commitGuide("unverified email cannot save student details",guidePath,guideValues,guideAccount.idToken,403);
await account("sendOobCode", {requestType:"VERIFY_EMAIL",idToken:guideAccount.idToken});
const guideCodes = await request("read emulator guide verification message",
  "http://127.0.0.1:9099/emulator/v1/projects/demo-scholyn/oobCodes",200,"GET");
const guideVerification = guideCodes.oobCodes.find(record=>record.email===guideIdentity.email);
assert.ok(guideVerification?.oobCode);
await account("update",{oobCode:guideVerification.oobCode});
const verifiedGuide = await account("signInWithPassword",guideIdentity);
assert.equal(verifiedGuide.localId,guideAccount.localId);
await commitGuide("guide rejects another uid", "careerGuideProfiles/"+sid,guideValues,verifiedGuide.idToken,403);
await commitGuide("guide rejects malformed mobile",guidePath,{...guideValues,...strings({mobile:"6000000000"})},verifiedGuide.idToken,403);
await commitGuide("guide rejects wrong class",guidePath,{...guideValues,...strings({classLevel:"8"})},verifiedGuide.idToken,403);
await commitGuide("guide rejects duplicate email",guidePath,{...guideValues,...strings({email:"demo@example.invalid"})},verifiedGuide.idToken,403);
await patch("guide rejects client timestamp",guidePath,{...guideValues,createdAt:{timestampValue:"2020-01-01T00:00:00Z"}},verifiedGuide.idToken,403);
await commitGuide("standalone guide owner registration",guidePath,guideValues,verifiedGuide.idToken);
const ownGuide = await read("guide owner reads own profile",guidePath,verifiedGuide.idToken);
assert.equal(ownGuide.fields.classLevel.stringValue,"10");
assert.ok(ownGuide.fields.createdAt.timestampValue);
await read("guide rejects signed-out read",guidePath,null,403);
await read("guide rejects other reader",guidePath,other,403);
await read("guide rejects profile listing","careerGuideProfiles",verifiedGuide.idToken,403);
await commitGuide("guide rejects profile updates",guidePath,guideValues,verifiedGuide.idToken,403);
await read("independent registration does not create a school user","users/"+guideAccount.localId,verifiedGuide.idToken,404);
await read("independent account cannot access another student profile","studentProfiles/"+sid,verifiedGuide.idToken,403);
await request("guide rejects other deleter",db+guidePath,403,"DELETE",null,other);
await request("guide owner deletes own profile",db+guidePath,200,"DELETE",null,verifiedGuide.idToken);
await read("guide owner confirms deletion",guidePath,verifiedGuide.idToken,404);
console.log(checks+" Firebase Auth and Firestore emulator checks passed");
