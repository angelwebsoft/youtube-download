const express = require("express");
const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");
const cors = require("cors");

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files
app.use(express.static(path.join(__dirname)));
app.use("/downloads", express.static(path.join(__dirname, "downloads")));

// Ensure downloads folder exists
const downloadsFolder = path.join(__dirname, "downloads");
if (!fs.existsSync(downloadsFolder)) {
    fs.mkdirSync(downloadsFolder, { recursive: true });
}

const ytDlpPath = "yt-dlp"; // Ensure yt-dlp is installed and accessible

// Handle video download request
app.post("/download", async (req, res) => {
    try {
        const { url } = req.body;
        if (!url) {
            return res.status(400).json({ error: "No URL provided", success: false });
        }

        const timestamp = Date.now();
        const outputFilename = `video_${timestamp}.mp4`;
        const outputPath = path.join(downloadsFolder, outputFilename);

        // Detect platform based on URL
        let command;
        if (url.includes("youtube.com") || url.includes("youtu.be")) {
            command = `${ytDlpPath} -f bestvideo+bestaudio --merge-output-format mp4 -o "${outputPath}" "${url}"`;
        } else if (url.includes("facebook.com") || url.includes("instagram.com")) {
            command = `${ytDlpPath} --cookies-from-browser chrome -f best --merge-output-format mp4 -o "${outputPath}" "${url}"`;
        } else {
            return res.status(400).json({ error: "Unsupported URL", success: false });
        }

        console.log("Executing command:", command);
        exec(command, { cwd: __dirname, maxBuffer: 1024 * 1024 * 10, shell: true }, (error, stdout, stderr) => {
            console.log("STDOUT:", stdout);
            console.error("STDERR:", stderr);

            if (error || !fs.existsSync(outputPath)) {
                return res.status(500).json({ error: "Download failed", details: stderr || error.message, success: false });
            }

            res.json({ success: true, file: `/downloads/${outputFilename}` });

            // Auto-delete file after 2 minutes
            setTimeout(() => {
                if (fs.existsSync(outputPath)) {
                    fs.unlink(outputPath, (unlinkErr) => {
                        if (unlinkErr) console.error(`Failed to delete ${outputFilename}:`, unlinkErr);
                        else console.log(`File ${outputFilename} deleted successfully.`);
                    });
                }
            }, 5000); // 2 minutes
        });
    } catch (error) {
        console.error("Server Error:", error);
        res.status(500).json({ error: "Internal server error", details: error.message, success: false });
    }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
