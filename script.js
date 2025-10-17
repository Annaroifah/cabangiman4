document.addEventListener('DOMContentLoaded', () => {
    // --- Konstanta dan State Awal ---
    const NUM_QUESTIONS = 30;
    const QUIZ_KEY = 'pai_quiz_completed';
    const RESULTS_KEY = 'pai_quiz_results';

    let currentQuestionIndex = 0;
    let studentName = '';
    let userAnswers = {}; // {1: 'A', 2: 'C', ...}
    let quizStartTime;
    let intervalId;
    let isQuizActive = false;
    let timeElapsed = 0;

    // --- DOM Elements ---
    const startScreen = document.getElementById('start-screen');
    const quizContainer = document.getElementById('quiz-container');
    const resultScreen = document.getElementById('result-screen');
    const adminSection = document.getElementById('admin-section');

    const startBtn = document.getElementById('start-quiz-btn');
    const studentNameInput = document.getElementById('student-name');
    const questionText = document.getElementById('question-text');
    const optionsContainer = document.getElementById('options-container');
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const submitBtn = document.getElementById('submit-btn');
    const indicator = document.getElementById('question-indicator');
    const timerDisplay = document.getElementById('timer');
    const downloadBtn = document.getElementById('download-results-btn');

    // --- Data Soal (Simulasi 30 Soal PAI) ---
    // CATATAN: Soal ini hanyalah simulasi dan jawaban benar ('correctAnswer')
    // mungkin tidak sesuai dengan materi PAI sebenarnya.
    const quizQuestions = Array.from({ length: NUM_QUESTIONS }, (_, i) => ({
        id: i + 1,
        question: `Soal #${i + 1}: Apa yang dimaksud dengan salah satu cabang iman yang berhubungan dengan perilaku sosial? (Simulasi)`,
        options: {
            A: `Opsi A Soal ${i + 1}`,
            B: `Opsi B Soal ${i + 1}`,
            C: `Opsi C Soal ${i + 1}`,
            D: `Opsi D Soal ${i + 1}`
        },
        // Atur jawaban benar bergantian (A, B, C, D, A, B, ...)
        correctAnswer: ['A', 'B', 'C', 'D'][i % 4] 
    }));


    // --- 1. Pencegahan Pengerjaan Ulang (Single Attempt Check) ---
    const hasCompleted = localStorage.getItem(QUIZ_KEY) === 'true';

    if (hasCompleted) {
        startScreen.classList.add('hidden');
        quizContainer.classList.add('hidden');
        adminSection.classList.remove('hidden'); // Selalu tampilkan admin section jika sudah selesai
        displayCompletionMessage();
    } else {
        // Tampilkan Admin Section di awal, jika belum selesai
        adminSection.classList.remove('hidden');
    }

    function displayCompletionMessage() {
        const message = document.createElement('div');
        message.className = 'card result-card';
        message.innerHTML = `
            <h3>Kuis Selesai</h3>
            <p>Kamu sudah menyelesaikan kuis ini. Terima kasih!</p>
            <p>Silakan lihat hasil akhir Anda di bawah.</p>
        `;
        // Cek apakah ada hasil tersimpan dari pengerjaan sebelumnya (untuk ditampilkan)
        const lastResult = JSON.parse(localStorage.getItem('pai_quiz_last_result'));
        if (lastResult) {
             message.innerHTML += `
                <p>Skor Terakhir: <strong>${lastResult.skor} / ${NUM_QUESTIONS}</strong></p>
                <p>Tanggal Selesai: ${lastResult.tanggal}</p>
             `;
        }
        document.querySelector('.container').insertBefore(message, adminSection);
    }
    
    // Tampilkan admin section di awal, atau setelah pesan completion
    // Ini memastikan guru/admin bisa download kapan saja.

    // --- 2. Fungsi Timer ---
    function formatTime(totalSeconds) {
        const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
        const seconds = (totalSeconds % 60).toString().padStart(2, '0');
        return `${minutes}:${seconds}`;
    }

    function startTimer() {
        quizStartTime = new Date();
        timeElapsed = 0;
        intervalId = setInterval(() => {
            timeElapsed++;
            timerDisplay.textContent = `Waktu: ${formatTime(timeElapsed)}`;
        }, 1000);
    }

    function stopTimer() {
        clearInterval(intervalId);
    }


    // --- 3. Logika Navigasi dan Tampilan Soal ---
    function loadQuestion(index) {
        // Tambahkan kelas fade-in untuk animasi
        const qCard = document.querySelector('.question-card');
        qCard.classList.remove('fade-in');
        // Pemicu reflow untuk mengulang animasi
        void qCard.offsetWidth; 
        qCard.classList.add('fade-in');

        currentQuestionIndex = index;
        const qData = quizQuestions[index];

        // Update indikator
        indicator.textContent = `${index + 1} dari ${NUM_QUESTIONS}`;

        // Update teks soal
        questionText.textContent = qData.question;

        // Update opsi jawaban
        optionsContainer.innerHTML = '';
        Object.entries(qData.options).forEach(([key, value]) => {
            const id = `q${qData.id}-option-${key}`;
            const isChecked = userAnswers[qData.id] === key;
            const labelClass = isChecked ? 'option-label selected' : 'option-label';

            const input = `<input type="radio" id="${id}" name="question-${qData.id}" value="${key}" ${isChecked ? 'checked' : ''} ${!isQuizActive ? 'disabled' : ''}>`;
            const label = `<label for="${id}" class="${labelClass}">${key}. ${value}</label>`;
            
            optionsContainer.innerHTML += input + label;
        });

        // Tambahkan event listener untuk pilihan jawaban
        optionsContainer.querySelectorAll('input[type="radio"]').forEach(radio => {
            radio.addEventListener('change', handleAnswerChange);
        });

        // Update tombol navigasi
        prevBtn.disabled = index === 0;
        nextBtn.disabled = index === NUM_QUESTIONS - 1;

        // Tampilkan tombol Kirim jika di soal terakhir
        submitBtn.classList.toggle('hidden', index !== NUM_QUESTIONS - 1);
        nextBtn.classList.toggle('hidden', index === NUM_QUESTIONS - 1);

        // Tombol kirim hanya aktif jika semua soal sudah dijawab
        updateSubmitButtonState();
    }
    
    function updateSubmitButtonState() {
        const allAnswered = Object.keys(userAnswers).length === NUM_QUESTIONS;
        if (isQuizActive) {
             submitBtn.disabled = !allAnswered;
        } else {
             submitBtn.disabled = true;
        }
    }


    function handleAnswerChange(event) {
        if (!isQuizActive) return;

        const radio = event.target;
        const questionId = parseInt(radio.name.split('-')[1]);
        const answer = radio.value;
        userAnswers[questionId] = answer;
        
        // Update tampilan label yang dipilih
        optionsContainer.querySelectorAll('.option-label').forEach(label => {
            label.classList.remove('selected');
        });
        document.querySelector(`label[for="${radio.id}"]`).classList.add('selected');

        updateSubmitButtonState();
    }


    // --- 4. Penilaian dan Penyimpanan Hasil ---
    function calculateScore() {
        let score = 0;
        quizQuestions.forEach(q => {
            if (userAnswers[q.id] === q.correctAnswer) {
                score++;
            }
        });
        return score;
    }

    function finishQuiz() {
        if (!isQuizActive) return;
        stopTimer();
        isQuizActive = false; // Nonaktifkan kuis
        
        const finalScore = calculateScore();
        const finishTime = new Date();
        const formattedDate = finishTime.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
        const timeTakenFormatted = formatTime(timeElapsed);

        // Simpan data hasil
        const resultData = {
            nama: studentName,
            skor: finalScore,
            waktuSelesai: timeTakenFormatted,
            tanggal: formattedDate
        };

        // 4a. Simpan hasil di localStorage
        let allResults = JSON.parse(localStorage.getItem(RESULTS_KEY) || '[]');
        allResults.push(resultData);
        localStorage.setItem(RESULTS_KEY, JSON.stringify(allResults));
        localStorage.setItem('pai_quiz_last_result', JSON.stringify(resultData)); // Simpan hasil terakhir
        localStorage.setItem(QUIZ_KEY, 'true'); // Set kuis sudah selesai

        // 4b. Tampilkan Hasil
        quizContainer.classList.add('hidden');
        resultScreen.classList.remove('hidden');
        adminSection.classList.remove('hidden');
        
        document.getElementById('final-score').textContent = `${finalScore}`;
        document.getElementById('time-taken').textContent = timeTakenFormatted;

        const resultMessage = finalScore >= NUM_QUESTIONS * 0.7 ? "Kerja bagus! Terus tingkatkan kemampuanmu 💪" : "Terima kasih telah mencoba! Jangan menyerah, pelajari lagi materi ini.";
        document.getElementById('result-message').textContent = resultMessage;

        // Nonaktifkan tombol kuis (walaupun sudah hidden)
        startBtn.disabled = true;
        submitBtn.disabled = true;
        prevBtn.disabled = true;
        nextBtn.disabled = true;
    }


    // --- 5. Logika Download Hasil CSV ---
    function downloadResults() {
        const results = JSON.parse(localStorage.getItem(RESULTS_KEY) || '[]');
        
        if (results.length === 0) {
            alert('Belum ada hasil kuis yang tersimpan.');
            return;
        }

        // Header CSV
        let csvContent = "Nama,Skor,Waktu Selesai,Tanggal\n";

        // Body CSV
        results.forEach(row => {
            csvContent += `${row.nama},${row.skor},${row.waktuSelesai},${row.tanggal}\n`;
        });

        // Buat Blob dan Link untuk Download
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        link.setAttribute('href', url);
        link.setAttribute('download', 'hasil_kuis.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // --- 6. Event Listeners ---
    startBtn.addEventListener('click', () => {
        studentName = studentNameInput.value.trim();
        if (studentName) {
            startScreen.classList.add('hidden');
            quizContainer.classList.remove('hidden');
            isQuizActive = true;
            startTimer();
            loadQuestion(0);
        } else {
            alert('Mohon masukkan nama Anda untuk memulai kuis.');
            studentNameInput.focus();
        }
    });

    prevBtn.addEventListener('click', () => {
        if (currentQuestionIndex > 0) {
            loadQuestion(currentQuestionIndex - 1);
        }
    });

    nextBtn.addEventListener('click', () => {
        if (currentQuestionIndex < NUM_QUESTIONS - 1) {
            loadQuestion(currentQuestionIndex + 1);
        }
    });

    submitBtn.addEventListener('click', () => {
        if (confirm('Apakah Anda yakin ingin mengirim semua jawaban? Kuis akan selesai.')) {
            finishQuiz();
        }
    });

    downloadBtn.addEventListener('click', downloadResults);
});