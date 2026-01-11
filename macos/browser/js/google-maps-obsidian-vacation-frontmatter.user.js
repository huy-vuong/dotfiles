// ==UserScript==
// @name         Google Maps Obsidian Vacation Frontmatter
// @namespace    http://tampermonkey.net/
// @version      0.1
// @description  Convert Google Maps pages to a YAML frontmatter for vacation notes in Obsidian
// @author       huy-vuong
// @match        https://www.google.com/maps/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=google.com
// @grant        none
// ==/UserScript==

const outputs = new Set();

setInterval(() => {
  const shareModalHeader = [...document.querySelectorAll("h1.lfPIob")].find(
    (h1) => h1.textContent === "Share"
  );
  if (!shareModalHeader) {
    return;
  }

  // Short URL
  const copyLinkButton = document.querySelector("button.oucrtf.PpaGLb");
  if (!copyLinkButton) {
    return;
  }
  const shortUrl = copyLinkButton.previousSibling.value;

  // Coordinates
  const coordinateString = new URL(window.location).pathname.split("!3d")[1];
  const [latitude, longitudeWithTail] = coordinateString.split("!4d");
  const [longitude] = longitudeWithTail.split("!");

  // Opening Hours
  const openingHoursForWeek = [...document.querySelectorAll(".y0skZc")]
    .map((tr) => {
      // Extract
      const dayOfWeek = tr
        .querySelector(".ylH6lf")
        .querySelectorAll("div")[0].textContent;
      const openingHours = [...tr.querySelectorAll(".G8aQO")].map(
        (td) => td.textContent
      );
      return { dayOfWeek, openingHours };
    })
    .filter(({ openingHours }) => !openingHours.includes("Closed"))
    .map(({ dayOfWeek, openingHours }) => {
      // Transform
      const GOOGLE_EN_DASH = "–";
      const GOOGLE_NARROW_NO_BREAK_SPACE = " "; // 8239
      return {
        dayOfWeek: dayOfWeek.toLowerCase(),
        openingHours: openingHours.map((googleString) => {
          if (googleString.trim() === "Open 24 hours") {
            return "24/7";
          }
          const [googleStart, googleEnd] = googleString.split(GOOGLE_EN_DASH);

          const [googleEndTime, googleEndMeridiemIndicator] = googleEnd.split(
            GOOGLE_NARROW_NO_BREAK_SPACE
          );
          const googleEndHour =
            googleEndTime.startsWith("12") &&
            googleEndMeridiemIndicator === "AM"
              ? "24"
              : googleEndTime.startsWith("12") &&
                googleEndMeridiemIndicator === "PM"
              ? "12"
              : googleEndMeridiemIndicator === "PM"
              ? String(Number(googleEndTime.split(":")[0]) + 12)
              : googleEndTime.split(":")[0];
          const googleEndMinute = googleEndTime.split(":")[1] ?? "00";
          const outputEnd = googleEndTime.includes(":")
            ? googleEndTime
            : `${googleEndHour}:${googleEndMinute}`;

          const googleStartTime = googleStart.split(
            GOOGLE_NARROW_NO_BREAK_SPACE
          )[0];
          const googleStartMeridiemIndicator =
            googleStart.split(GOOGLE_NARROW_NO_BREAK_SPACE)[1] ??
            googleEndMeridiemIndicator;
          const googleStartHour =
            googleStartTime.startsWith("12") &&
            googleStartMeridiemIndicator === "AM"
              ? "00"
              : googleStartTime.startsWith("12") &&
                googleStartMeridiemIndicator === "PM"
              ? "12"
              : googleStartMeridiemIndicator === "PM"
              ? String(Number(googleStartTime.split(":")[0]) + 12)
              : googleStartTime.split(":")[0].length < 2
              ? `0${googleStartTime.split(":")[0]}`
              : googleStartTime.split(":")[0];
          const googleStartMinute = googleStartTime.split(":")[1] ?? "00";
          const outputStart = `${googleStartHour}:${googleStartMinute}`;

          return `${outputStart}-${outputEnd}`;
        }),
      };
    })
    .toSorted((a, b) => {
      const dayOfWeekOrdering = [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
      ];
      return (
        dayOfWeekOrdering.indexOf(a.dayOfWeek) -
        dayOfWeekOrdering.indexOf(b.dayOfWeek)
      );
    });

  // Output
  const output = [
    `google: ${shortUrl}`,
    `coordinates: ${latitude}, ${longitude}`,
    ...openingHoursForWeek.map(
      ({ dayOfWeek, openingHours }) =>
        `${dayOfWeek}: ${openingHours.join("; ")}`
    ),
  ].join("\n");

  // Modal
  const shareableContent = copyLinkButton.parentElement.parentElement;
  if (shareableContent.children.length < 3) {
    shareableContent.appendChild(shareableContent.children[0].cloneNode());
    shareableContent.children[2].innerText = output;
  }
}, 1000);
