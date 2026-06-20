let model;
let classNames = ["Menggunakan Helm", "Tidak Menggunakan Helm"];

const MODEL_URL = "./tfjs_model/model.json";
const CLASS_NAMES_URL = "./tfjs_model/class_names.json";

const imageUpload = document.getElementById("imageUpload");
const previewImage = document.getElementById("previewImage");
const previewText = document.getElementById("previewText");
const dropArea = document.getElementById("dropArea");
const predictButton = document.getElementById("predictButton");
const resultEl = document.getElementById("result");
const confidenceEl = document.getElementById("confidence");
const probabilitiesEl = document.getElementById("probabilities");

async function loadClassNames() {
  try {
    const response = await fetch(CLASS_NAMES_URL, { cache: "no-store" });
    if (response.ok) {
      const loaded = await response.json();
      if (Array.isArray(loaded) && loaded.length > 0) {
        classNames = loaded;
      }
    }
  } catch (error) {
    console.warn("class_names.json tidak ditemukan, memakai default.");
  }
}

async function loadModel() {
  resultEl.innerText = "Memuat model...";
  confidenceEl.innerText = "Silakan tunggu hingga model siap digunakan.";
  predictButton.disabled = true;

  try {
    await loadClassNames();
    model = await tf.loadGraphModel(MODEL_URL);

    resultEl.innerText = "Model siap digunakan.";
    confidenceEl.innerText = "Unggah gambar pekerja atau area proyek untuk memulai prediksi.";
    predictButton.disabled = false;
  } catch (error) {
    console.error(error);
    resultEl.innerText = "Model gagal dimuat.";
    confidenceEl.innerText = error.message;
  }
}

function showPreview(file) {
  if (!file) return;

  previewImage.src = URL.createObjectURL(file);
  previewImage.style.display = "block";
  previewText.style.display = "none";

  resultEl.innerText = "Gambar berhasil diunggah.";
  confidenceEl.innerText = model ? "Klik tombol Analisis untuk memulai prediksi." : "Model masih dimuat.";
  probabilitiesEl.innerHTML = "<p>Detail prediksi akan muncul setelah gambar dianalisis.</p>";
}

imageUpload.addEventListener("change", (event) => {
  showPreview(event.target.files[0]);
});

dropArea.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropArea.classList.add("dragover");
});

dropArea.addEventListener("dragleave", () => {
  dropArea.classList.remove("dragover");
});

dropArea.addEventListener("drop", (event) => {
  event.preventDefault();
  dropArea.classList.remove("dragover");

  const file = event.dataTransfer.files[0];
  if (file) {
    imageUpload.files = event.dataTransfer.files;
    showPreview(file);
  }
});

function renderProbabilities(data) {
  let html = "";

  data.forEach((score, index) => {
    const percent = score * 100;
    const label = classNames[index] || `Kelas ${index}`;

    html += `
      <div class="prob-item">
        <div class="prob-row">
          <span>${label}</span>
          <b>${percent.toFixed(2)}%</b>
        </div>
        <div class="bar">
          <div class="bar-fill" style="width: ${percent}%"></div>
        </div>
      </div>
    `;
  });

  probabilitiesEl.innerHTML = html;
}

async function predictImage() {
  if (!model) {
    resultEl.innerText = "Model belum siap.";
    confidenceEl.innerText = "Silakan tunggu hingga model selesai dimuat.";
    return;
  }

  if (!previewImage.src) {
    resultEl.innerText = "Belum ada gambar.";
    confidenceEl.innerText = "Silakan unggah gambar terlebih dahulu.";
    return;
  }

  resultEl.innerText = "Menganalisis gambar...";
  confidenceEl.innerText = "Mohon tunggu sebentar.";

  try {
    const input = tf.tidy(() => {
      return tf.browser.fromPixels(previewImage)
        .resizeBilinear([160, 160])
        .toFloat()
        .div(127.5)
        .sub(1)
        .expandDims(0);
    });

    const output = model.predict(input);
    const data = Array.from(await output.data());

    input.dispose();
    output.dispose();

    const confidence = Math.max(...data);
    const predictedIndex = data.indexOf(confidence);
    const predictedLabel = classNames[predictedIndex] || `Kelas ${predictedIndex}`;

    resultEl.innerText = `Hasil: ${predictedLabel}`;
    confidenceEl.innerText = `Tingkat keyakinan model: ${(confidence * 100).toFixed(2)}%`;

    renderProbabilities(data);
  } catch (error) {
    console.error(error);
    resultEl.innerText = "Prediksi gagal.";
    confidenceEl.innerText = error.message;
  }
}

loadModel();
