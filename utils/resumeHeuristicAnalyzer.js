/**
 * Deterministic, content-aware resume analyzer used as a resilient fallback
 * when the external LLM API is unavailable or returns an error.
 * Ensures every resume is scored and parsed strictly from its actual content.
 */

const SKILL_CATALOG = {
  languages: [
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust",
    "SQL", "HTML", "CSS", "PHP", "Ruby", "Kotlin", "Swift"
  ],
  frameworks: [
    "React", "Next.js", "Node.js", "Express", "Flask", "FastAPI", "Django",
    "Spring Boot", "Angular", "Vue", "Tailwind CSS", "Bootstrap", "Pandas",
    "NumPy", "Matplotlib", "Scikit-learn", "TensorFlow", "PyTorch"
  ],
  databases: [
    "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "DynamoDB", "Oracle", "Firebase"
  ],
  tools: [
    "Git", "GitHub", "GitLab", "VS Code", "Postman", "Docker", "Kubernetes",
    "Jira", "Webpack", "Vite", "Pytest", "Jest", "Linux"
  ],
  cloud: [
    "AWS", "GCP", "Azure", "Vercel", "Heroku", "Netlify", "CI/CD"
  ],
  coreCS: [
    "REST APIs", "REST API", "OOP", "Data Structures", "Algorithms",
    "System Design", "DBMS", "Operating Systems", "Debugging", "Unit Testing"
  ]
};

const ROLE_REQUIREMENTS = {
  python: ["Python", "Flask", "FastAPI", "Django", "SQL", "PostgreSQL", "SQLite", "Git", "REST APIs", "Docker", "Pytest", "OOP"],
  backend: ["Python", "Java", "Node.js", "Express", "Spring Boot", "SQL", "PostgreSQL", "Redis", "Docker", "REST APIs", "Microservices", "CI/CD"],
  fullstack: ["JavaScript", "TypeScript", "React", "Next.js", "Node.js", "SQL", "PostgreSQL", "MongoDB", "Git", "REST APIs", "Docker", "Tailwind CSS"],
  frontend: ["JavaScript", "TypeScript", "React", "Next.js", "HTML", "CSS", "Tailwind CSS", "Git", "REST APIs", "Jest"],
  data: ["Python", "SQL", "Pandas", "NumPy", "Matplotlib", "PostgreSQL", "MySQL", "Excel", "Statistics"],
  aiml: ["Python", "Pandas", "NumPy", "Scikit-learn", "TensorFlow", "PyTorch", "SQL", "Git", "REST APIs"],
  devops: ["Docker", "Kubernetes", "Linux", "AWS", "CI/CD", "Git", "Python"],
  sde: ["Python", "Java", "C++", "JavaScript", "Data Structures", "Algorithms", "OOP", "SQL", "Git", "System Design", "REST APIs"]
};

const WEAK_PHRASES = [
  "my resume", "i want a good job", "good company", "good salary",
  "i know computer", "many other things", "hardworking", "honest",
  "sincere", "punctual", "call me:", "no details", "did a project using technology",
  "very useful and successful", "many achievements", "hereby declare"
];

const ACTION_VERBS = [
  "built", "developed", "designed", "implemented", "created", "tested",
  "optimized", "automated", "deployed", "integrated", "debugged", "fixed",
  "analyzed", "generated", "architected", "managed", "collaborated", "documented"
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasTerm(text, term) {
  if (term === "C++") return /\bC\+\+/i.test(text);
  if (term === "C#") return /\bC#/i.test(text);
  const pattern = new RegExp(`(^|[^a-zA-Z0-9])${escapeRegex(term)}([^a-zA-Z0-9]|$)`, "i");
  return pattern.test(text);
}

function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function getTargetRoleKey(targetRole = "") {
  const r = targetRole.toLowerCase();
  if (r.includes("python")) return "python";
  if (r.includes("frontend")) return "frontend";
  if (r.includes("java") || r.includes("backend")) return "backend";
  if (r.includes("full stack") || r.includes("fullstack")) return "fullstack";
  if (r.includes("data")) return "data";
  if (r.includes("ai") || r.includes("ml")) return "aiml";
  if (r.includes("devops")) return "devops";
  return "sde";
}

function splitSections(lines) {
  const sectionMap = { header: [] };
  let current = "header";

  const matchSection = (line) => {
    const clean = line.replace(/[:\-|]/g, "").trim().toUpperCase();
    if (/^(PROFESSIONAL SUMMARY|SUMMARY|CAREER OBJECTIVE|OBJECTIVE|ABOUT ME)$/.test(clean)) return "summary";
    if (/^(TECHNICAL SKILLS|SKILLS|CORE COMPETENCIES)$/.test(clean)) return "skills";
    if (/^(PROJECTS|ACADEMIC PROJECTS|KEY PROJECTS)$/.test(clean)) return "projects";
    if (/^(EXPERIENCE|INTERNSHIP EXPERIENCE|WORK EXPERIENCE|INTERNSHIPS)$/.test(clean)) return "experience";
    if (/^(EDUCATION|ACADEMIC DETAILS)$/.test(clean)) return "education";
    if (/^(CERTIFICATIONS|CERTIFICATES|ACHIEVEMENTS)$/.test(clean)) return "certifications";
    if (/^(ADDITIONAL|HOBBIES|DECLARATION)$/.test(clean)) return "additional";
    return null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const sec = matchSection(line);
    if (sec) {
      current = sec;
      if (!sectionMap[current]) sectionMap[current] = [];
    } else {
      if (!sectionMap[current]) sectionMap[current] = [];
      sectionMap[current].push(line);
    }
  }
  return sectionMap;
}

function extractProjects(projectLines = [], allSkills = []) {
  if (!projectLines.length) return [];
  const projects = [];
  let current = null;

  for (const line of projectLines) {
    if (line.includes("|")) {
      if (current) projects.push(current);
      const [namePart, techPart] = line.split("|").map((s) => s.trim());
      const techs = techPart
        ? techPart.split(",").map((t) => t.trim()).filter(Boolean)
        : allSkills.slice(0, 3);
      current = {
        name: namePart || "Project",
        technologies: techs,
        description: "",
        keyHighlight: ""
      };
    } else if (!current) {
      current = {
        name: line.split(/[-–:]/)[0].trim().slice(0, 60) || "Listed Project",
        technologies: allSkills.slice(0, 3),
        description: line,
        keyHighlight: line
      };
    } else {
      current.description = current.description ? `${current.description} ${line}` : line;
      if (!current.keyHighlight && /\d+|built|designed|tested|created|implemented/i.test(line)) {
        current.keyHighlight = line;
      }
    }
  }
  if (current) projects.push(current);

  return projects.map((p) => ({
    ...p,
    description: p.description || "Project listed without detailed technical bullets.",
    keyHighlight: p.keyHighlight || p.description || "No quantified highlight provided."
  }));
}

function extractExperience(expLines = []) {
  if (!expLines.length) return [];
  const joined = expLines.join(" ").toLowerCase();
  if (joined.includes("no details") || (joined.includes("fresher") && expLines.length <= 2)) {
    return [];
  }

  const experiences = [];
  let current = null;
  for (const line of expLines) {
    if (line.includes("|")) {
      if (current) experiences.push(current);
      const parts = line.split("|").map((s) => s.trim());
      current = {
        role: parts[0] || "Developer",
        company: parts[1] || "Organization",
        duration: parts[2] || "Recent",
        responsibilities: []
      };
    } else if (current) {
      current.responsibilities.push(line);
    }
  }
  if (current) experiences.push(current);
  return experiences;
}

export function analyzeResumeDeterministically(resumeText, targetRole = "Software Engineer") {
  const cleanText = (resumeText || "").trim();
  const lowerText = cleanText.toLowerCase();
  const lines = cleanText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const sections = splitSections(lines);

  // Extract name
  const firstLine = (sections.header?.[0] || lines[0] || "Candidate").trim();
  const isGenericHeader = /^(my resume|resume|curriculum vitae|cv)$/i.test(firstLine);
  const candidateName = isGenericHeader
    ? (sections.header?.[1]?.split("|")[0]?.trim() || "Candidate")
    : firstLine.split("|")[0].trim();

  // Extract categorized skills
  const categorizedSkills = {};
  const allMatchedSkills = [];
  for (const [cat, list] of Object.entries(SKILL_CATALOG)) {
    const matched = list.filter((skill) => hasTerm(cleanText, skill));
    categorizedSkills[cat] = matched;
    allMatchedSkills.push(...matched);
  }

  // Contact & Formatting Signals
  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(cleanText);
  const hasPhone = /(\+?\d[\d\s\-()]{8,}\d)/.test(cleanText);
  const hasLinkedInOrGithub = /(linkedin\.com|github\.com|portfolio)/i.test(cleanText);
  const hasProperSections = ["summary", "skills", "projects", "education"].filter((s) => sections[s]?.length > 0).length;

  // Quality & Red Flag Signals
  const weakMatches = WEAK_PHRASES.filter((p) => lowerText.includes(p));
  const actionVerbMatches = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(cleanText));
  const metricMatches = cleanText.match(/\b\d+(\.\d+)?\s*(%|ms|x|scenarios|bugs|interns|users|requests|apis|endpoints|projects)\b/gi) || [];

  const projects = extractProjects(sections.projects, allMatchedSkills);
  const experience = extractExperience(sections.experience);

  const hasVagueProject = /did a project using technology|very useful and successful/i.test(cleanText);
  const hasRealProjects = projects.length > 0 && !hasVagueProject;

  // Education extraction
  const eduLines = sections.education || [];
  const education = eduLines.length
    ? [{
        degree: eduLines[0].split("|")[0]?.trim() || "Degree Program",
        institution: eduLines[0].split("|")[1]?.trim() || eduLines[1] || "Institution",
        year: (cleanText.match(/\b20(2[0-9]|30)\b/) || ["2026"])[0]
      }]
    : [];

  // Scoring Logic (strictly differentiated by resume evidence)
  let formattingScore = 40;
  if (hasEmail) formattingScore += 15;
  if (hasPhone) formattingScore += 10;
  if (hasLinkedInOrGithub) formattingScore += 12;
  formattingScore += hasProperSections * 6;
  if (isGenericHeader) formattingScore -= 15;
  if (lowerText.includes("hobbies") || lowerText.includes("declaration")) formattingScore -= 10;
  if (lowerText.includes("call me:")) formattingScore -= 8;
  formattingScore = clamp(formattingScore, 15, 96);

  let skillsScore = 25 + Math.min(allMatchedSkills.length * 4.5, 58);
  if (lowerText.includes("i know computer") || lowerText.includes("many other things")) skillsScore -= 18;
  if (lowerText.includes("typing") || lowerText.includes("internet")) skillsScore -= 8;
  skillsScore = clamp(skillsScore, 15, 95);

  let projectScore = 18;
  if (hasRealProjects) {
    projectScore = 48 + Math.min(projects.length * 14, 28) + Math.min(metricMatches.length * 6, 15) + Math.min(actionVerbMatches.length * 2, 10);
  } else if (hasVagueProject) {
    projectScore = 22;
  }
  projectScore = clamp(projectScore, 12, 95);

  let experienceScore = 20;
  if (experience.length > 0) {
    const bulletCount = experience.reduce((acc, e) => acc + e.responsibilities.length, 0);
    experienceScore = 52 + Math.min(experience.length * 14, 20) + Math.min(bulletCount * 6, 18) + Math.min(metricMatches.length * 4, 10);
  }
  experienceScore = clamp(experienceScore, 15, 94);

  // Role Match
  const roleKey = getTargetRoleKey(targetRole);
  const expectedSkills = ROLE_REQUIREMENTS[roleKey] || ROLE_REQUIREMENTS.sde;
  const strongSkills = expectedSkills.filter((s) => allMatchedSkills.some((m) => m.toLowerCase() === s.toLowerCase()));
  const missingSkills = expectedSkills.filter((s) => !strongSkills.includes(s)).slice(0, 6);
  const roleMatchScore = clamp(
    25 + (strongSkills.length / Math.max(expectedSkills.length, 1)) * 65 - weakMatches.length * 4,
    18,
    95
  );

  // ATS Score
  let atsScore = 30 + (hasEmail ? 10 : 0) + (hasLinkedInOrGithub ? 8 : 0) +
    Math.min(actionVerbMatches.length * 3.5, 24) +
    Math.min(metricMatches.length * 5, 16) +
    (strongSkills.length * 2.5) -
    weakMatches.length * 5;
  atsScore = clamp(atsScore, 18, 95);

  const overallScore = clamp(
    atsScore * 0.22 +
    skillsScore * 0.20 +
    projectScore * 0.22 +
    experienceScore * 0.16 +
    formattingScore * 0.10 +
    roleMatchScore * 0.10
  );

  // Build targeted improvements based on actual findings
  const improvements = [];
  if (!hasEmail || !hasLinkedInOrGithub) {
    improvements.push({
      priority: "high",
      issue: "Missing professional contact links",
      suggestion: "Include a professional email address, GitHub profile, and LinkedIn URL in the header."
    });
  }
  if (weakMatches.length > 0) {
    improvements.push({
      priority: "high",
      issue: `Generic or unprofessional phrasing detected (${weakMatches.slice(0, 3).join(", ")})`,
      suggestion: "Replace vague adjectives and personal statements with concise, technical summaries and measurable achievements."
    });
  }
  if (!hasRealProjects || metricMatches.length === 0) {
    improvements.push({
      priority: "high",
      issue: hasVagueProject ? "Vague project description lacks tech stack and outcomes" : "Add quantified metrics to projects and experience",
      suggestion: "Describe each project with specific frameworks, architecture choices, and measurable outcomes (e.g., API endpoints tested, bugs resolved, latency reduced)."
    });
  }
  if (experience.length === 0) {
    improvements.push({
      priority: "medium",
      issue: "No detailed internship or work experience bullets",
      suggestion: "Highlight internships, open-source contributions, or capstone engineering workflows with concrete action verbs."
    });
  }
  if (missingSkills.length > 0) {
    improvements.push({
      priority: "medium",
      issue: `Missing key keywords for ${targetRole}`,
      suggestion: `Consider building and showcasing hands-on experience in: ${missingSkills.slice(0, 4).join(", ")}.`
    });
  }

  // Tailored interview questions referencing actual projects/skills
  const resumeInterviewQuestions = [];
  if (hasRealProjects && projects[0]) {
    resumeInterviewQuestions.push({
      question: `In your "${projects[0].name}" project (${projects[0].technologies.join(", ")}), how did you structure the core logic and handle validation or error states?`,
      focus: "Project Architecture & Implementation"
    });
  }
  if (strongSkills.length > 0) {
    resumeInterviewQuestions.push({
      question: `You listed ${strongSkills.slice(0, 3).join(", ")} on your resume. Walk me through a real debugging or design challenge you solved using ${strongSkills[0]}.`,
      focus: "Technical Depth"
    });
  } else {
    resumeInterviewQuestions.push({
      question: `Which programming language and project are you most comfortable demonstrating for a ${targetRole} role, and what did you build with it?`,
      focus: "Core Technical Foundations"
    });
  }
  if (experience.length > 0 && experience[0]) {
    resumeInterviewQuestions.push({
      question: `During your role as ${experience[0].role} at ${experience[0].company}, how did you collaborate via Git/code reviews and validate your changes?`,
      focus: "Engineering Workflow"
    });
  } else {
    resumeInterviewQuestions.push({
      question: `How do you test and structure your code (unit tests, Git branching, debugging) when building an application from scratch?`,
      focus: "Software Engineering Practices"
    });
  }

  const summaryParts = [];
  if (overallScore >= 75) {
    summaryParts.push(`Strong, well-structured resume for ${targetRole} (${overallScore}/100) with clear technical skills (${strongSkills.slice(0, 4).join(", ") || "core stack"}) and concrete project/internship evidence.`);
  } else if (overallScore >= 55) {
    summaryParts.push(`Moderate resume for ${targetRole} (${overallScore}/100). Adding quantified impact metrics and closing key skill gaps will improve shortlist rates.`);
  } else {
    summaryParts.push(`Weak resume for ${targetRole} (${overallScore}/100). Major revisions are needed: replace generic statements with specific projects, measurable outcomes, professional contact details, and verified technical skills.`);
  }

  return {
    overallScore,
    atsScore,
    skillsScore,
    projectScore,
    experienceScore,
    formattingScore,
    roleMatchScore,
    analysisMode: "heuristic",
    personalInfo: {
      name: candidateName,
      summary: sections.summary?.slice(0, 2).join(" ") || `Candidate targeting ${targetRole}.`
    },
    education,
    categorizedSkills,
    projects,
    experience,
    roleComparison: {
      strongSkills,
      missingSkills,
      recommendedSkills: missingSkills.slice(0, 3)
    },
    resumeInterviewQuestions,
    improvements,
    missingKeywords: missingSkills,
    summary: summaryParts.join(" ")
  };
}
