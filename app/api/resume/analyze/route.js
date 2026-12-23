import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/utils/db";
import { ResumeProfile } from "@/utils/schema";
import { createChatSession, cleanAndParseJson, extractTextFromPdfBuffer } from "@/utils/ClaudeAIModal";
import { analyzeResumeDeterministically } from "@/utils/resumeHeuristicAnalyzer";

export const maxDuration = 60;

// POST /api/resume/analyze
// Extracts structured entities (skills by category, projects, experience), calculates ATS breakdown, compares against target role, and generates resume interview questions.
export async function POST(request) {
  try {
    let userId = "guest_user";
    let userEmail = "candidate@prep-ai.com";

    try {
      const authResult = await auth();
      if (authResult?.userId) userId = authResult.userId;
      const user = await currentUser();
      if (user?.primaryEmailAddress?.emailAddress) {
        userEmail = user.primaryEmailAddress.emailAddress;
      }
    } catch (_) {}

    const body = await request.json();
    let { resumeText, targetRole = "Software Engineer", fileName = "resume.pdf" } = body;

    if (!resumeText || !resumeText.trim()) {
      return NextResponse.json({ error: "Resume text or document content is required" }, { status: 400 });
    }

    // Auto-detect and extract if raw PDF binary/bytecode was passed in resumeText
    if (resumeText.trim().startsWith("%PDF")) {
      try {
        const extracted = await extractTextFromPdfBuffer(Buffer.from(resumeText, "binary"));
        if (extracted && extracted.trim().length > 20) {
          resumeText = extracted.trim();
        }
      } catch (pdfErr) {
        console.warn("[POST /api/resume/analyze] Raw PDF extraction attempt:", pdfErr.message);
      }
    }

    const prompt = `You are PREP-AI's Chief Talent Officer and Principal Technical Hiring Manager with 15+ years of recruitment and ATS engineering experience at FAANG and top startups.

Analyze this resume for the target position: "${targetRole}".

RESUME CONTENT:
"""
${resumeText.substring(0, 5000)}
"""

Tasks:
1. Extract structured profile data:
   - Personal information (Name, Professional Summary)
   - Education (Degree, College/University, Graduation Year)
   - Categorized skills: Languages, Frameworks, Databases, Tools, Cloud & DevOps, Core CS
   - Projects (Project Name, Technologies Used, Description, Responsibilities/Impact)
   - Work/Internship Experience (Company, Role, Duration, Responsibilities)

2. Evaluate ATS & Quality Assessment (Score 0-100 for each):
   - overallScore (0-100)
   - atsScore (0-100)
   - skillsScore (0-100)
   - projectScore (0-100)
   - experienceScore (0-100)
   - formattingScore (0-100)
   - roleMatchScore (0-100)

3. Compare Candidate Skills vs Target Role Requirements:
   - strongSkills: Demonstrated skills matching the role
   - missingSkills: Critical skills required for ${targetRole} not present or not demonstrated in resume
   - prioritizedMissingSkills: Array of objects { "skill": "...", "priority": "Critical" | "High" | "Medium", "reason": "Why it matters for ${targetRole}" }
   - recommendedSkills: High-leverage skills to learn

4. Generate 3-5 Tailored Resume-Based Interview Questions that reference the candidate's exact projects, architecture choices, and stated skills.

5. Priority Actionable Improvements (high, medium, low) and Missing Keywords.

Return ONLY a valid JSON object in this exact structure:
{
  "overallScore": 82,
  "atsScore": 78,
  "skillsScore": 85,
  "projectScore": 80,
  "experienceScore": 75,
  "formattingScore": 90,
  "roleMatchScore": 84,
  "personalInfo": {
    "name": "Candidate Name",
    "summary": "Short 1-2 sentence extracted or inferred professional summary"
  },
  "education": [
    {
      "degree": "B.Tech Computer Science",
      "institution": "University Name",
      "year": "2025"
    }
  ],
  "categorizedSkills": {
    "languages": ["JavaScript", "TypeScript", "Python", "Java", "SQL"],
    "frameworks": ["React", "Next.js", "Node.js", "Express", "Spring Boot"],
    "databases": ["PostgreSQL", "MongoDB", "Redis", "MySQL"],
    "tools": ["Git", "Docker", "Postman", "Webpack", "Vite"],
    "cloud": ["AWS S3", "Vercel", "GCP"],
    "coreCS": ["Data Structures", "Algorithms", "System Design", "OOP"]
  },
  "projects": [
    {
      "name": "Project Title",
      "technologies": ["React", "Node.js", "PostgreSQL"],
      "description": "Brief 1-2 sentence description of project impact and features",
      "keyHighlight": "Handled authentication with JWT and optimized SQL queries"
    }
  ],
  "experience": [
    {
      "company": "Company / Organization",
      "role": "Software Developer Intern",
      "duration": "6 Months",
      "responsibilities": ["Built RESTful APIs", "Improved frontend page load time by 30%"]
    }
  ],
  "roleComparison": {
    "strongSkills": ["React", "Node.js", "PostgreSQL", "REST APIs"],
    "missingSkills": ["Docker", "Microservices Architecture", "Redis Caching", "CI/CD Pipelines"],
    "prioritizedMissingSkills": [
      { "skill": "Microservices Architecture", "priority": "Critical", "reason": "Core backend scalability requirement" },
      { "skill": "Redis Caching", "priority": "High", "reason": "Expected for low-latency API performance" },
      { "skill": "Docker", "priority": "Medium", "reason": "Containerization for consistent deployments" }
    ],
    "recommendedSkills": ["System Design Patterns", "Kubernetes Basics"]
  },
  "resumeInterviewQuestions": [
    {
      "question": "In your [Project Name] project, how did you architect the state management and database schema?",
      "focus": "Architecture & Data Modeling"
    },
    {
      "question": "You listed [Skill/Tech] on your resume. Can you explain a challenging bug or performance bottleneck you debugged with it?",
      "focus": "Debugging & Technical Depth"
    }
  ],
  "improvements": [
    { "priority": "high", "issue": "Quantify project achievements with metrics", "suggestion": "Add % improvements, user counts, or latency reductions." },
    { "priority": "medium", "issue": "Missing key keywords for " + "${targetRole}", "suggestion": "Include terms like Unit Testing, CI/CD, and Microservices." }
  ],
  "missingKeywords": ["Docker", "Microservices", "REST API Design", "Unit Testing", "CI/CD"],
  "summary": "Executive summary of the candidate resume strengths and the top recommendation to increase shortlist chances."
}`;

    let analysis = null;
    try {
      const session = createChatSession();
      const result = await session.sendMessage(prompt);
      const responseText = result.response.text();
      analysis = cleanAndParseJson(responseText);
    } catch (aiErr) {
      console.warn("[POST /api/resume/analyze] Claude parsing error:", aiErr.message);
    }

    // Content-aware deterministic fallback if AI format failed or API key is unavailable
    if (!analysis || typeof analysis.overallScore === "undefined") {
      analysis = analyzeResumeDeterministically(resumeText, targetRole);
    } else {
      analysis.analysisMode = "ai";
      if (analysis.roleComparison && !analysis.roleComparison.prioritizedMissingSkills && Array.isArray(analysis.roleComparison.missingSkills)) {
        analysis.roleComparison.prioritizedMissingSkills = analysis.roleComparison.missingSkills.map((skill, idx) => ({
          skill,
          priority: idx < 2 ? "Critical" : idx < 4 ? "High" : "Medium",
          reason: `Required for ${targetRole} and not sufficiently demonstrated in resume`
        }));
      }
    }

    // Persist to DB
    try {
      await db.insert(ResumeProfile).values({
        userId,
        userEmail,
        fileName: fileName || "resume.pdf",
        rawResumeText: resumeText.substring(0, 8000),
        targetRole,
        overallScore: analysis.overallScore,
        atsScore: analysis.atsScore,
        impactScore: analysis.roleMatchScore,
        extractedSkills: JSON.stringify(analysis.categorizedSkills || {}),
        extractedProjects: JSON.stringify(analysis.projects || []),
        extractedExperience: JSON.stringify(analysis.experience || []),
        missingSkills: JSON.stringify(analysis.roleComparison?.missingSkills || []),
        analysisJson: JSON.stringify(analysis),
        createdAt: new Date().toISOString()
      });
    } catch (dbErr) {
      console.warn("[POST /api/resume/analyze] DB insert warning:", dbErr.message);
    }

    return NextResponse.json(analysis);
  } catch (error) {
    console.error("[POST /api/resume/analyze]", error);
    return NextResponse.json({ error: "Failed to analyze resume. Please try again." }, { status: 500 });
  }
}
