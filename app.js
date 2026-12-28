var audioOn = false;
var doneCount = 0;
var savedMin = 0;
var nextTicket = 4;
var queue = [
    "BN-001: Nguyễn Văn An (Vai gáy - 10 kim)",
    "BN-002: Trần Thị Bình (Thần kinh tọa - 14 kim)",
    "BN-003: Lê Minh Châu (Liệt VII - 8 kim)"
];
var bedState = {};
for (var i = 1; i <= 10; i++) {
    bedState[i] = { status: "EMPTY", sec: 0, patient: "", warned: false };
}

function extractPatientName(recordStr) {
    var afterColon = recordStr.split(":")[1] || recordStr;
    var pureName = afterColon.split("(")[0] || afterColon;
    return pureName.trim();
}

function extractTicketNumber(recordStr) {
    var ticketPart = recordStr.split(":")[0] || "";
    return ticketPart.replace("BN-", "").trim();
}

function initBeds() {
    var grid = document.getElementById("bedsGrid");
    for (var i = 1; i <= 10; i++) {
        var card = document.createElement("div");
        card.id = "card-" + i;
        card.className = "bed-card";

        var title = document.createElement("div");
        title.style.fontWeight = "800";
        title.style.fontSize = "13px";
        title.innerText = "GIƯỜNG " + i;

        var time = document.createElement("div");
        time.id = "time-" + i;
        time.className = "timer";
        time.innerText = "--:--";

        var info = document.createElement("div");
        info.id = "info-" + i;
        info.style.fontSize = "11px";
        info.style.color = "#cbd5e1";
        info.style.minHeight = "28px";
        info.innerText = "Sẵn sàng đón BN";

        var btn = document.createElement("button");
        btn.id = "btn-" + i;
        btn.className = "btn";
        btn.innerText = "Nhận BN";
        btn.setAttribute("data-id", i);
        btn.onclick = function() { handleBed(Number(this.getAttribute("data-id"))); };

        card.appendChild(title);
        card.appendChild(time);
        card.appendChild(info);
        card.appendChild(btn);
        grid.appendChild(card);
    }
}

var viVoice = null;

function loadVietnameseVoice() {
    if (!window.speechSynthesis) return;
    var voices = window.speechSynthesis.getVoices();
    for (var i = 0; i < voices.length; i++) {
        // Ưu tiên giọng HoaiMy/NamMinh trên Edge hoặc giọng Google/Linh/An trên Chrome/iOS
        if (voices[i].lang.indexOf("vi") !== -1) {
            viVoice = voices[i];
            if (voices[i].name.indexOf("HoaiMy") !== -1 || voices[i].name.indexOf("Google") !== -1) {
                break;
            }
        }
    }
}

if (window.speechSynthesis && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = loadVietnameseVoice;
}

function enableAudio() {
    audioOn = true;
    loadVietnameseVoice();
    var b = document.getElementById("audioBtn");
    b.style.background = "#059669";
    b.innerText = "🔊 Loa Bật";
    speakText("Hệ thống loa điều phối tự động đã sẵn sàng.");
}

function speakText(msg) {
    if (!audioOn) return;
    if (window.speechSynthesis) {
        if (!viVoice) loadVietnameseVoice();
        if (viVoice) {
            window.speechSynthesis.cancel();
            var u = new SpeechSynthesisUtterance(msg);
            u.voice = viVoice;
            u.lang = "vi-VN";
            u.rate = 0.95;
            window.speechSynthesis.speak(u);
            return;
        }
    }

function showTab(name) {
    var list = ["beds", "map", "queue", "report"];
    for (var i = 0; i < list.length; i++) {
        document.getElementById("tab-" + list[i]).classList.add("hidden");
        document.getElementById("nav-" + list[i]).classList.remove("active");
    }
    document.getElementById("tab-" + name).classList.remove("hidden");
    document.getElementById("nav-" + name).classList.add("active");
    updateTextViews();
}

function addPatient() {
    var name = document.getElementById("ptName").value.trim();
    var proto = document.getElementById("ptProto").value;
    if (!name) { alert("Vui lòng nhập tên bệnh nhân!"); return; }
    var ticketCode = String(nextTicket++).padStart(3, "0");
    queue.push("BN-" + ticketCode + ": " + name + " (" + proto + ")");
    document.getElementById("ptName").value = "";
    updateTextViews();
    showTab("beds");
}

function handleBed(id) {
    var st = bedState[id];
    if (st.status === "EMPTY") {
        if (queue.length === 0) { alert("Hàng đợi trống! Hãy sang mục Cấp Số."); showTab("queue"); return; }
        var pt = queue.shift();
        var fast = document.getElementById("fastMode").checked;
        st.status = "ACTIVE";
        st.sec = fast ? 123 : 1200;
        st.patient = pt;
        st.warned = false;
        
        var ptName = extractPatientName(pt);
        speakText("Mời bệnh nhân " + ptName + " vào giường số " + id + ".");
    } else {
        st.status = "EMPTY";
        st.sec = 0;
        st.patient = "";
        doneCount += 1;
        savedMin += 4;
        moveRobotTo(id);
    }
    refreshBedUI(id);
    updateTextViews();
}

function refreshBedUI(id) {
    var st = bedState[id];
    var card = document.getElementById("card-" + id);
    var time = document.getElementById("time-" + id);
    var info = document.getElementById("info-" + id);
    var btn = document.getElementById("btn-" + id);

    card.className = "bed-card";
    if (st.status === "EMPTY") {
        time.innerText = "--:--";
        info.innerText = "Sẵn sàng đón BN";
        btn.className = "btn";
        btn.innerText = "Nhận BN";
    } else if (st.status === "ACTIVE") {
        card.classList.add("active");
        time.innerText = fmtTime(st.sec);
        info.innerText = st.patient;
        btn.className = "btn btn-gray";
        btn.innerText = "Rút kim sớm";
    } else if (st.status === "WARNING") {
        card.classList.add("warning");
        time.innerText = fmtTime(st.sec);
        info.innerText = "🤖 Xe đang mang khay tới";
        btn.className = "btn btn-amber";
        btn.innerText = "Đổi Khay Mới";
    } else {
        card.classList.add("finished");
        time.innerText = "00:00";
        info.innerText = "🤖 Khay mới chờ sẵn";
        btn.className = "btn btn-red";
        btn.innerText = "Rút Kim & Thu Khay";
    }
}

function fmtTime(s) {
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" + m : m) + ":" + (r < 10 ? "0" + r : r);
}

function updateTextViews() {
    document.getElementById("statDone").innerText = doneCount + " ca";
    document.getElementById("statSaved").innerText = savedMin + " phút";
    document.getElementById("queueText").innerText = queue.length > 0 ? ("Hàng đợi hiện tại:\n• " + queue.join("\n• ")) : "Hiện không có bệnh nhân chờ.";
    var rev = (doneCount * 180000).toLocaleString("vi-VN");
    document.getElementById("reportSummary").innerText =
        "• Tổng số ca hoàn thành: " + doneCount + " ca\n" +
        "• Doanh thu ước tính: " + rev + " VNĐ\n" +
        "• Thời gian Robot tiết kiệm: " + savedMin + " phút\n" +
        "• Tăng công suất: +" + Math.floor(savedMin / 20) + " ca/buổi";
}

function copyZaloReport() {
    var txt = "BÁO CÁO ĐIỆN CHÂM:\n" + document.getElementById("reportSummary").innerText;
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    alert("Đã copy báo cáo! Bạn mở Zalo và Dán để gửi:\n\n" + txt);
}

setInterval(function() {
    for (var id = 1; id <= 10; id++) {
        var st = bedState[id];
        if (st.status === "ACTIVE" || st.status === "WARNING") {
            if (st.sec > 0) st.sec -= 1;
            if (st.sec === 120 && !st.warned) {
                st.status = "WARNING";
                st.warned = true;
                moveRobotTo(id);
                if (queue.length > 0) {
                    var nextRecord = queue[0];
                    var nextTicketNum = extractTicketNumber(nextRecord);
                    var nextPtName = extractPatientName(nextRecord);
                    speakText("Mời bệnh nhân số " + nextTicketNum + ", " + nextPtName + ", chuẩn bị vào giường số " + id + ".");
                } else {
                    speakText("Giường số " + id + " còn 2 phút, xe robot đang mang khay tới.");
                }
            }
            if (st.sec === 0 && st.status !== "FINISHED") {
                st.status = "FINISHED";
                speakText("Giường số " + id + " đã hết thời gian điện châm.");
            }
            refreshBedUI(id);
        }
    }
}, 1000);

var canvas = document.getElementById("clinicCanvas");
var ctx = canvas.getContext("2d");
var rx = 180, ry = 385, tx = 180, ty = 385;
var hx = 180, hy = 150, hdir = 1;

function moveRobotTo(bedId) {
    var row = (bedId <= 5) ? (bedId - 1) : (bedId - 6);
    tx = (bedId <= 5) ? 135 : 225;
    ty = 45 + row * 68;
    document.getElementById("robotBadge").innerText = "Tới G." + bedId;
}

function moveRobotDock() {
    tx = 180; ty = 385;
    document.getElementById("robotBadge").innerText = "Về trạm";
}

function loopMap() {
    ctx.clearRect(0, 0, 360, 420);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(115, 10, 130, 355);

    for (var i = 1; i <= 10; i++) {
        var isLeft = i <= 5;
        var row = isLeft ? (i - 1) : (i - 6);
        var bx = isLeft ? 10 : 280;
        var by = 22 + row * 68;
        var st = bedState[i].status;
        ctx.fillStyle = (st === "EMPTY") ? "#334155" : (st === "ACTIVE" ? "#059669" : (st === "WARNING" ? "#d97706" : "#e11d48"));
        ctx.fillRect(bx, by, 70, 44);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText("G." + i, bx + 24, by + 26);
    }

    ctx.fillStyle = "#0284c7";
    ctx.fillRect(145, 372, 70, 26);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText("TRẠM KHAY", 152, 389);

    hy += hdir * 0.8;
    if (hy > 320 || hy < 50) hdir *= -1;
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath(); ctx.arc(hx, hy, 7, 0, Math.PI * 2); ctx.fill();

    var blocked = Math.hypot(hx - rx, hy - ry) < 28;
    if (!blocked) {
        if (Math.abs(rx - 180) > 3 && Math.abs(ty - ry) > 4) rx += Math.sign(180 - rx) * 2;
        else if (Math.abs(ty - ry) > 2) ry += Math.sign(ty - ry) * 2;
        else if (Math.abs(tx - rx) > 2) rx += Math.sign(tx - rx) * 2;
    }

    ctx.fillStyle = blocked ? "rgba(244,63,94,0.25)" : "rgba(56,189,248,0.2)";
    ctx.beginPath(); ctx.arc(rx, ry, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = blocked ? "#f43f5e" : "#38bdf8";
    ctx.beginPath(); ctx.arc(rx, ry, 12, 0, Math.PI * 2); ctx.fill();

    requestAnimationFrame(loopMap);
}

initBeds();
updateTextViews();
loopMap();
