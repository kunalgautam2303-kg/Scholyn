// Never initialise a production client on a project Pages origin.
window.SCHOLYN_PAGES_PREVIEW = window.location?.hostname?.endsWith(".github.io") === true;
window.SCHOLYN_FIREBASE_CONFIG = window.SCHOLYN_PAGES_PREVIEW ? null : {
    apiKey: "AIzaSyCVzZqCluhd2okliZVQdCIYcKbeSNde1EQ",
    authDomain: "scholyn-49ea2.firebaseapp.com",
    projectId: "scholyn-49ea2",
    storageBucket: "scholyn-49ea2.firebasestorage.app",
    messagingSenderId: "710698322576",
    appId: "1:710698322576:web:cd7993486c6c793ce5a615"
};

window.SCHOLYN_FIREBASE_COLLECTIONS = {
    users: "users",
    schools: "schools",
    counselors: "counselors",
    students: "students",
    counselingBookings: "counselingBookings",
    careerFairRequests: "careerFairRequests",
    workshopRequests: "workshopRequests",
    payments: "payments",
    supportTickets: "supportTickets",
    dashboardStores: "dashboardStores"
};

window.SCHOLYN_REGISTRATION_WEBHOOK_URL = "";
