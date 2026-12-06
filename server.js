
import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import cookieParser from "cookie-parser";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// ==========================================
// App Configuration
// ==========================================

app.disable("x-powered-by");
app.use(express.json());
app.use(cookieParser());

// ==========================================
// PDF Upload Configuration
// ==========================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExtension =
      path.extname(file.originalname).toLowerCase() === ".pdf";

    if (!isPdfMime || !isPdfExtension) {
      return cb(new Error("Only PDF files are allowed."));
    }

    cb(null, true);
  },
});

// ==========================================
// Health Check
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "ReLearn",
  });
});

// ==========================================
// Admin Authentication Configuration
// ==========================================

const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH;
const ADMIN_SECRET = process.env.ADMIN_SECRET;

const loginAttempts = {};

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000;

// ==========================================
// Login Lockout Middleware
// ==========================================

function checkLockout(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const attempt = loginAttempts[ip];

  if (!attempt) return next();

  const now = Date.now();

  if (now - attempt.firstAttempt >= LOCKOUT_DURATION) {
    delete loginAttempts[ip];
    return next();
  }

  if (attempt.attempts >= MAX_ATTEMPTS) {
    return res.status(429).json({
      error: "Too many failed login attempts. Please try again later.",
    });
  }

  next();
}

function recordFailedLogin(ip) {
  const now = Date.now();

  if (
    !loginAttempts[ip] ||
    now - loginAttempts[ip].firstAttempt >= LOCKOUT_DURATION
  ) {
    loginAttempts[ip] = {
      firstAttempt: now,
      attempts: 0,
    };
  }

  loginAttempts[ip].attempts += 1;
}

// ==========================================
// Admin Authorization Middleware
// ==========================================

function adminAuth(req, res, next) {
  const token = req.cookies?.admin_token;

  if (!token) {
    return res.status(401).json({
      error: "Unauthorized - no session token",
    });
  }

  try {
    req.admin = jwt.verify(token, ADMIN_SECRET);
    next();
  } catch {
    return res.status(401).json({
      error: "Unauthorized - invalid token",
    });
  }
}

function adminOnly(req, res, next) {
  if (!req.admin || req.admin.role !== "admin") {
    return res.status(403).json({
      error: "Forbidden - admin access required",
    });
  }

  next();
}

// ==========================================
// Admin Login Endpoint
// ==========================================

app.post("/api/admin/login", checkLockout, async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const { username, password } = req.body || {};

  if (!ADMIN_USERNAME || !ADMIN_PASSWORD_HASH || !ADMIN_SECRET) {
    return res.status(500).json({
      error: "Admin authentication is not configured.",
    });
  }

  if (!username || !password) {
    recordFailedLogin(ip);

    return res.status(400).json({
      error: "Username and password are required.",
    });
  }

  try {
    const match = await bcrypt.compare(password, ADMIN_PASSWORD_HASH);

    if (match && username === ADMIN_USERNAME) {
      const token = jwt.sign(
        { username, role: "admin" },
        ADMIN_SECRET,
        { expiresIn: "15m" }
      );

      res.cookie("admin_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: 15 * 60 * 1000,
        path: "/",
      });

      delete loginAttempts[ip];

      return res.json({
        success: true,
        message: "Logged in successfully",
      });
    }
  } catch (err) {
    console.error("Admin login error:", err.message);
  }

  recordFailedLogin(ip);

  return res.status(401).json({
    error: "Invalid credentials",
  });
});

// ==========================================
// Admin Logout Endpoint
// ==========================================

app.post("/api/admin/logout", (req, res) => {
  res.clearCookie("admin_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });

  res.json({
    success: true,
    message: "Logged out successfully",
  });
});

// ==========================================
// Protect Admin API Routes
// ==========================================

app.use("/api/admin", adminAuth, adminOnly);

// ==========================================
// PDF Upload & Text Extraction Endpoint
// ==========================================

app.post("/api/upload-pdf", upload.single("pdf"), async (req, res) => {
  let pdfDocument;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "No PDF file uploaded.",
      });
    }

    const pdfFile = req.file;

    const isValidPdf =
      pdfFile.buffer.subarray(0, 5).toString() === "%PDF-";

    if (!isValidPdf) {
      return res.status(400).json({
        success: false,
        error: "Invalid PDF file.",
      });
    }

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(pdfFile.buffer),
      useSystemFonts: true,
    });

    pdfDocument = await loadingTask.promise;

    const extractedPages = [];

    for (
      let pageNumber = 1;
      pageNumber <= pdfDocument.numPages;
      pageNumber++
    ) {
      const page = await pdfDocument.getPage(pageNumber);
      const textContent = await page.getTextContent();

      const pageText = textContent.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");

      extractedPages.push(pageText);
    }

    const extractedText = extractedPages
      .join("\n")
      .replace(/\s+/g, " ")
      .trim();

    if (!extractedText) {
      return res.status(422).json({
        success: false,
        error:
          "No readable text was found. This PDF may contain scanned images.",
      });
    }

    console.log("PDF extraction successful:", pdfFile.originalname);
    console.log("Pages:", pdfDocument.numPages);
    console.log("Extracted characters:", extractedText.length);

    return res.status(200).json({
      success: true,
      message: "PDF uploaded and text extracted successfully.",
      filename: pdfFile.originalname,
      size: pdfFile.size,
      mimetype: pdfFile.mimetype,
      pageCount: pdfDocument.numPages,
      extractedText,
    });
  } catch (err) {
    console.error("PDF extraction error:", err);

    return res.status(500).json({
      success: false,
      error: "Failed to extract text from the PDF.",
    });
  } finally {
    if (pdfDocument) {
      await pdfDocument.destroy().catch(() => {});
    }
  }
});

// ==========================================
// Serve Frontend
// ==========================================

// Local development: serve files from public/.
// Vercel serves the public/ directory automatically.
if (!process.env.VERCEL) {
  app.use(express.static(path.join(__dirname, "public")));
}

// ==========================================
// Error Handler
// ==========================================

app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }

  if (err) {
    return res.status(400).json({
      success: false,
      error: err.message || "Request failed.",
    });
  }

  next();
});

// ==========================================
// 404 Handler
// ==========================================

app.use((req, res) => {
  res.status(404).send("Page not found");
});

// ==========================================
// Start Server
// ==========================================

// Start a local server during development.
// Vercel imports the exported Express app directly.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`ReLearn backend running at http://localhost:${PORT}`);
  });
}

export default app;
