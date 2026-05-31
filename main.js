import { fetchFile } from "@ffmpeg/util";
// loadFFmpeg();
import { FFmpeg } from "@ffmpeg/ffmpeg";

const ffmpeg = new FFmpeg();

const fileInput = document.getElementById("fileInput");
const processBtn = document.getElementById("processBtn");
const statusEl = document.getElementById("status");
const preview = document.getElementById("preview");
const downloadWrap = document.getElementById("downloadWrap");
const pitchRange = document.getElementById("pitchRange");
const pitchValue = document.getElementById("pitchValue");

async function urlToBlobURL(url, mime) {
  // این fetch کاملاً static است و Vite نمی‌تواند ?import تزریق کند
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok)
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  const buf = await res.arrayBuffer();
  const blob = new Blob([buf], { type: mime });
  return URL.createObjectURL(blob);
}

async function loadFFmpeg() {
  try {
    setStatus("در حال بارگذاری FFmpeg...");

    ffmpeg.on("log", ({ message }) => console.log("[ffmpeg]", message));

    console.log("1");

    const base = "/ffmpeg";

    const coreURL = await urlToBlobURL(
      `${base}/ffmpeg-core.js`,
      "text/javascript",
    );
    const wasmURL = await urlToBlobURL(
      `${base}/ffmpeg-core.wasm`,
      "application/wasm",
    );
    const workerURL = await urlToBlobURL(
      `${base}/worker.js`,
      "text/javascript",
    );

    await ffmpeg.load({ coreURL, wasmURL, workerURL });

    console.log("2");
    setStatus("آماده است.");
  } catch (e) {
    console.error(e);
    setStatus("خطا در بارگذاری FFmpeg (کنسول را ببین)");
  }
}

pitchRange.addEventListener("input", () => {
  pitchValue.textContent = pitchRange.value;
});

function setStatus(text) {
  statusEl.textContent = text;
}

function clearOutput() {
  preview.innerHTML = "";
  downloadWrap.innerHTML = "";
}

function isVideo(file) {
  return file.type.startsWith("video/");
}

function isAudio(file) {
  return file.type.startsWith("audio/");
}

async function loadFFmpeg2() {
  try {
    setStatus("در حال بارگذاری FFmpeg...");

    ffmpeg.on("progress", ({ progress }) => {
      if (!isNaN(progress)) {
        setStatus(`در حال پردازش... ${Math.round(progress * 100)}%`);
      }
    });

    ffmpeg.on("log", ({ message }) => {
      console.log(message);
    });

    console.log(1);
    await ffmpeg.load({
      coreURL: "/ffmpeg/ffmpeg-core.js",
      wasmURL: "/ffmpeg/ffmpeg-core.wasm",
      workerURL: "/ffmpeg/worker.js",
    });
    console.log(2);

    setStatus("آماده است. فایل انتخاب کن.");
    processBtn.disabled = false;
  } catch (err) {
    console.error(err);
    setStatus("خطا در بارگذاری FFmpeg");
  }
}

fileInput.addEventListener("change", () => {
  clearOutput();
  const file = fileInput.files[0];
  if (file) {
    setStatus(`فایل انتخاب شد: ${file.name}`);
  }
});

processBtn.addEventListener("click", async () => {
  const file = fileInput.files[0];

  if (!file) {
    setStatus("اول یک فایل انتخاب کن.");
    return;
  }

  if (!isAudio(file) && !isVideo(file)) {
    setStatus("فقط فایل صوتی یا ویدیویی پشتیبانی می‌شود.");
    return;
  }

  processBtn.disabled = true;
  clearOutput();

  try {
    const pitchFactor = parseFloat(pitchRange.value);
    const sampleRate = 44100;
    const newRate = Math.round(sampleRate * pitchFactor);
    const tempo = 1 / pitchFactor;
    const audioFilter = `asetrate=${newRate},atempo=${tempo}`;

    const safeName = file.name.replace(/\s+/g, "_");
    const inputName = `input_${safeName}`;

    setStatus("در حال خواندن فایل...");
    await ffmpeg.writeFile(inputName, await fetchFile(file));

    if (isVideo(file)) {
      const outputName = "output_video.mp4";

      setStatus("در حال نازک کردن صدای ویدیو...");
      await ffmpeg.exec([
        "-i",
        inputName,
        "-af",
        audioFilter,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        outputName,
      ]);

      const data = await ffmpeg.readFile(outputName);
      const blob = new Blob([data.buffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);

      preview.innerHTML = `<video controls src="${url}"></video>`;
      downloadWrap.innerHTML = `
        <a class="download" href="${url}" download="thin_voice_video.mp4">
          دانلود ویدیوی خروجی
        </a>
      `;

      setStatus("ویدیوی خروجی آماده شد.");
    } else {
      const outputName = "output_audio.mp3";

      setStatus("در حال نازک کردن فایل صوتی...");
      await ffmpeg.exec([
        "-i",
        inputName,
        "-af",
        audioFilter,
        "-vn",
        "-c:a",
        "libmp3lame",
        "-b:a",
        "192k",
        outputName,
      ]);

      const data = await ffmpeg.readFile(outputName);
      const blob = new Blob([data.buffer], { type: "audio/mpeg" });
      const url = URL.createObjectURL(blob);

      preview.innerHTML = `<audio controls src="${url}"></audio>`;
      downloadWrap.innerHTML = `
        <a class="download" href="${url}" download="thin_voice_audio.mp3">
          دانلود فایل صوتی خروجی
        </a>
      `;

      setStatus("فایل صوتی خروجی آماده شد.");
    }
  } catch (err) {
    console.error(err);
    setStatus("خطا در پردازش فایل.");
  } finally {
    processBtn.disabled = false;
  }
});

loadFFmpeg();
