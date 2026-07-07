"use strict";

function scholynFieldValue(id){
  const element = document.getElementById(id);
  return element ? element.value.trim() : "";
}

window.buildProfile = function(role){
  const schoolName = scholynFieldValue("associatedSchoolName") || scholynFieldValue("schoolName");
  const code = scholynFieldValue("schoolCode").toUpperCase();
  const linkStatus = code ? "linked" : "not_linked";

  if(role === "school"){
    const generatedCode = `SCH-${Math.floor(1000 + Math.random() * 9000)}`;
    return {
      role,
      displayName: scholynFieldValue("schoolName"),
      schoolName: scholynFieldValue("schoolName"),
      principalName: scholynFieldValue("principalName"),
      careerCounselorName: scholynFieldValue("careerCounselorName") || scholynFieldValue("counselorName"),
      email: scholynFieldValue("email") || scholynFieldValue("schoolEmail"),
      mobile: scholynFieldValue("mobile"),
      website: scholynFieldValue("website"),
      address: scholynFieldValue("address"),
      city: scholynFieldValue("city"),
      state: scholynFieldValue("state"),
      board: scholynFieldValue("board"),
      numberOfStudents: scholynFieldValue("numberOfStudents") || scholynFieldValue("studentCount"),
      schoolCode: generatedCode,
      approvalStatus: "pending_approval",
      subscriptionStatus: "free_after_career_fair"
    };
  }

  if(!schoolName){
    throw new Error("Associated School Name is required.");
  }

  if(role === "counselor"){
    return {
      role,
      displayName: scholynFieldValue("fullname") || scholynFieldValue("name"),
      name: scholynFieldValue("fullname") || scholynFieldValue("name"),
      designation: scholynFieldValue("designation"),
      email: scholynFieldValue("email"),
      mobile: scholynFieldValue("mobile"),
      principalName: scholynFieldValue("principalName"),
      schoolCode: code,
      associatedSchoolName: schoolName,
      schoolLinkStatus: linkStatus,
      status: "active"
    };
  }

  const classLevel = scholynFieldValue("studentClass") || scholynFieldValue("classLevel");
  const stream = ["11", "12", "Class 11", "Class 12"].includes(classLevel) ? scholynFieldValue("stream") : "Not Applicable";

  return {
    role,
    displayName: scholynFieldValue("fullname") || scholynFieldValue("name"),
    name: scholynFieldValue("fullname") || scholynFieldValue("name"),
    email: scholynFieldValue("email"),
    mobile: scholynFieldValue("mobile"),
    parentMobile: scholynFieldValue("parentMobile"),
    classLevel,
    stream,
    subjects: scholynFieldValue("subjects"),
    principalName: scholynFieldValue("principalName"),
    schoolCode: code,
    associatedSchoolName: schoolName,
    schoolLinkStatus: linkStatus,
    status: "active"
  };
};
