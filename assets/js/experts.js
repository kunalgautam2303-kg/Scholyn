"use strict";
async function renderDirectory() {
  const grid = document.getElementById("counselorGrid");
  try {
    const response = await fetch("../data/counselors.json");
    if (!response.ok) throw Error("Directory unavailable");
    const {counselors} = await response.json();
    const cards = counselors.filter(profile => profile?.verified === true && profile.id && profile.name)
      .map(profile => {
        const card = document.createElement("article");
        const info = document.createElement("div");
        const image = new Image(88,88);
        image.alt = "";
        image.src = "../assets/images/" + encodeURIComponent(profile.photo);
        const name = document.createElement("h2");
        name.textContent = profile.name;
        const credential = document.createElement("strong");
        credential.textContent = profile.credential;
        const focus = document.createElement("p");
        focus.textContent = profile.focus;
        info.append(name,credential,focus);
        if (/^https:\/\/wa\.me\/\d+\?/.test(profile.contact)) {
          const link = document.createElement("a");
          link.href = profile.contact;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Connect on WhatsApp ↗";
          info.append(link);
        }
        card.append(image,info);
        return card;
      });
    if(cards.length) grid.replaceChildren(...cards);
    else grid.innerHTML = '<p>No verified counselors are listed yet. <a href="../about/#contact">Contact Scholyn</a> or <a href="../careers/stream-guide.html">open the Class 10 guide</a>.</p>';
  } catch {
    grid.innerHTML = '<p>We couldn’t load the directory. <a href="./">Try again</a> or <a href="../about/#contact">contact Scholyn</a>.</p>';
  }
}
renderDirectory();
