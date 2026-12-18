// GitHub icon hover animation handling (guarded against null if icon is moved or changed)
const githubIcon = document.querySelector('.github-icon');
if (githubIcon) {
  githubIcon.addEventListener('mouseenter', () => {
    githubIcon.classList.add('hovered');
    githubIcon.classList.remove('unhovered');
  });

  githubIcon.addEventListener('mouseleave', () => {
    githubIcon.classList.add('unhovered');
    githubIcon.classList.remove('hovered');
  });
}

// Local Clock Widget (Asia/Kolkata)
const myTime = document.getElementById("clock");

function currentTime() {
  if (!myTime) return;
  const now = new Date();
  const options = {
    timeZone: "Asia/Kolkata",
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  };

  const timeString = now.toLocaleString("en-IN", options);
  myTime.textContent = timeString;
}

if (myTime) {
  setInterval(currentTime, 1000);
  currentTime();
}

// Light / Dark Theme Toggle Controller
const themeToggleBtn = document.getElementById('theme-toggle');
const body = document.body;

function initTheme() {
  const savedTheme = localStorage.getItem('theme');

  if (savedTheme === 'light-mode' || savedTheme === 'light') {
    body.classList.remove('dark-mode');
    body.classList.add('light-mode');
  } else if (savedTheme === 'dark-mode' || savedTheme === 'dark') {
    body.classList.remove('light-mode');
    body.classList.add('dark-mode');
  } else {
    body.classList.remove('light-mode');
    body.classList.add('dark-mode');
  }
}

if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    if (body.classList.contains('dark-mode')) {
      body.classList.remove('dark-mode');
      body.classList.add('light-mode');
      localStorage.setItem('theme', 'light-mode');
    } else {
      body.classList.remove('light-mode');
      body.classList.add('dark-mode');
      localStorage.setItem('theme', 'dark-mode');
    }
  });
}

// Initialize theme state on script load
initTheme();
