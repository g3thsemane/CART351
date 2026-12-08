import { buildTerrain, onPeakSelect } from "./grid.js";

const form = document.querySelector("#response-form");
const input = document.querySelector("#response");
const message = document.querySelector("#response-message");
const button = form.querySelector("button");
const periodSelect = document.querySelector("#landscape-period");
const landscapeStatus = document.querySelector("#landscape-status");

let peaks = [];
let selectedWord;
let renderedPeriod;
let landscapeRequest = 0;

//submissions 
form.addEventListener("submit", async event => {
    event.preventDefault();
    const word = input.value.trim();
    if (!word) {
        message.textContent = "Please enter a word.";
        return;
    }

    button.disabled = true;
    try {
        const response = await fetch(form.action, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ word }),
        });
        const result = await response.json();
        message.textContent = result.message;
        if (response.ok) {
            form.reset();
            if (periodSelect.value !== "original") await refreshLandscape();
        }
    } catch {
        message.textContent = "Something went wrong. Please try again.";
    } finally {
        button.disabled = false;
    }
});

//show the peak's word and count in the landscape status. If no peak is selected, show a message based on whether there are peaks for the period.
function showPeak(peak) {
    if (peak) {
        const noun = peak.count === 1 ? "submission" : "submissions";
        landscapeStatus.textContent = `${peak.word} · ${peak.count} ${noun}`;
    } else {
        landscapeStatus.textContent = peaks.length ? "Click a peak to see its word and count." :
            "No submissions for this period.";
    }
}

//refresh the landscape with the selected period. If the period has changed, clear the selected word and show a loading message. Fetch the peaks for the selected period and build the terrain. If a peak is selected, show its word and count.
async function refreshLandscape() {
    const requestId = ++landscapeRequest;
    const period = periodSelect.value;
    if (period !== renderedPeriod) {
        selectedWord = undefined;
        landscapeStatus.textContent = "Loading landscape…";
    }
    const url = new URL(form.dataset.wordsUrl, window.location.href);
    url.searchParams.set("period", period);

    try {
        const response = await fetch(url);
        const result = await response.json();
        if (requestId !== landscapeRequest) return;
        if (!response.ok) throw new Error(result.message);

        peaks = result;
        renderedPeriod = period;
        //add the terrain word to each peak if it exists in the original peaks
        buildTerrain(peaks);
        showPeak(peaks.find(peak => peak.normalized_word === selectedWord));
    } catch (error) {
        if (requestId !== landscapeRequest) return;
        if (period !== renderedPeriod) {
            peaks = [];
            renderedPeriod = undefined;
            buildTerrain(peaks);
        }
        landscapeStatus.textContent = error.message || "Could not load this landscape.";
    }
}
//show the peak's word and count when a peak is selected. If the period has changed, do not show the peak.
periodSelect.addEventListener("change", refreshLandscape);
onPeakSelect(peak => {
    if (periodSelect.value !== renderedPeriod) return;
    selectedWord = peak?.normalized_word;
    showPeak(peak);
});
refreshLandscape();
