const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

// NILAI SENSOR AWAL (akan disesuaikan waktu)
let sensor = {
    suhu: 27,
    kelembapan: 60,
    cahaya: 800,
    gas: 350
};

function lerp(a, b, t) {
    return a + (b - a) * t;
}

// Range sensor sesuai kondisi JAM 9 – 13
function getTimeBasedTargets() {
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;

    // Jika di luar jam 9-13, tetap pakai batas terdekat
    let t;
    if (hour <= 9) t = 0;
    else if (hour >= 13) t = 1;
    else t = (hour - 9) / 4; // 4 jam interval

    return {
        suhu: lerp(28, 33, t),          // 24 → 33
        kelembapan: lerp(70, 45, t),    // 70 → 45
        cahaya: lerp(600, 1200, t),     // 600 → 1200
        gas: lerp(300, 500, t)          // 300 → 500
    };
}

// RANDOM ringan mengarah ke target waktu
function stepToward(current, target, maxStep) {
    const diff = target - current;
    const limited = Math.sign(diff) * Math.min(Math.abs(diff), maxStep);
    return parseFloat((current + limited + (Math.random() * 0.2 - 0.1)).toFixed(1));
}

// TIAP 1 DETIK — sensor menyesuaikan waktu & sedikit random
setInterval(() => {
    const target = getTimeBasedTargets();

    sensor.suhu = stepToward(sensor.suhu, target.suhu, 0.15);
    sensor.kelembapan = stepToward(sensor.kelembapan, target.kelembapan, 0.3);
    sensor.cahaya = stepToward(sensor.cahaya, target.cahaya, 5);
    sensor.gas = stepToward(sensor.gas, target.gas, 0.5);

    io.emit("sensorData", sensor);

}, 1000);

// Manual override dari Page A
io.on("connection", (socket) => {
    socket.emit("sensorData", sensor);

    socket.on("updateSensor", (data) => {
        if (data.suhu !== "") sensor.suhu = Number(data.suhu);
        if (data.kelembapan !== "") sensor.kelembapan = Number(data.kelembapan);
        if (data.cahaya !== "") sensor.cahaya = Number(data.cahaya);
        if (data.gas !== "") sensor.gas = Number(data.gas);

        io.emit("sensorData", sensor);
    });
});

server.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});
