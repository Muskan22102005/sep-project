const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

console.log("\n🔍 Checking Python environment...\n");

try {
  // Detect which Python executable will be used
  const venvPython =
    process.platform === "win32"
      ? path.join(__dirname, "..", "venv", "Scripts", "python.exe")
      : path.join(__dirname, "..", "venv", "bin", "python");

  let pythonCmd = fs.existsSync(venvPython) ? venvPython : "python";

  if (pythonCmd === "python") {
    console.warn(
      "⚠️  No .venv detected. Falling back to system Python.\n" +
        "   To fix: run `python -m venv venv` in the repo root and reinstall requirements.txt.\n"
    );
  } else {
    console.log(`✅ Using virtual environment: ${pythonCmd}`);
  }

  // Show Python version
  const version = execSync(`"${pythonCmd}" --version`).toString().trim();
  console.log(`🐍 Python Version: ${version}`);

  // Show backend environment variables
  console.log("\n🌍 Environment Variables:");
  console.log("  DATABASE_URL:", process.env.DATABASE_URL || "(not set)");
  console.log("  FLASK_ENV:", process.env.FLASK_ENV || "(not set)");
  console.log("  PORT:", process.env.PORT || "5000");
  console.log("--------------------------------------\n");
} catch (err) {
  console.error("❌ Error checking Python environment:", err.message);
}
