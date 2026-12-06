"use strict";

function scholynFieldValue(id){
  const element = document.getElementById(id);
  return element ? element.value.trim() : "";
}

window.buildProfile = function(role){
  const schoolName = scholynFieldValue("associatedSchoolName") || scholynFieldValue("schoolName");
  const code = scholynFieldValue("schoolCode").toUpperCase();

  if(role === "school"){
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
      schoolCode: "",
      approvalStatus: "pending_approval",
      accountStatus: "pending_approval",
      subscriptionStatus: "free_after_career_fair"
    };
  }

  if(!schoolName){
    throw new Error("Associated School Name is required.");
  }

  if(role === "counselor"){
    if(!code){
      throw new Error("An approved Scholyn School Code is required for counselor registration.");
    }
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
      schoolLinkStatus: "pending_school_verification",
      status: "pending_school_verification",
      accountStatus: "pending_school_verification"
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
    mobileVerified: false,
    classLevel,
    stream,
    subjects: scholynFieldValue("subjects"),
    principalName: scholynFieldValue("principalName"),
    schoolCode: code,
    associatedSchoolName: schoolName,
    schoolLinkStatus: code ? "pending_school_verification" : "not_linked",
    status: "pending_mobile_verification",
    accountStatus: "pending_mobile_verification"
  };
};
