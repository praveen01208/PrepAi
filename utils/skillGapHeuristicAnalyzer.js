/**
 * Deterministic, role-aware Skill Gap Analyzer used as a resilient fallback
 * when the external LLM API is unavailable or returns an error.
 */

const ROLE_SKILL_MATRIX = {
  python_fullstack: [
    {
      skill: "Python",
      aliases: ["python"],
      priority: "critical",
      reason: "Core backend language required for Python Full Stack roles",
      resources: [{ title: "Python Official Docs", type: "guide", url: "https://docs.python.org/3/", duration: "10 hrs" }]
    },
    {
      skill: "Django / FastAPI",
      aliases: ["django", "fastapi", "flask"],
      priority: "critical",
      reason: "Production Python web framework for backend services",
      resources: [{ title: "FastAPI Official Tutorial", type: "guide", url: "https://fastapi.tiangolo.com/tutorial/", duration: "12 hrs" }]
    },
    {
      skill: "REST API Development",
      aliases: ["rest api", "rest apis", "restful", "api development", "graphql"],
      priority: "critical",
      reason: "Required for building & integrating client-server endpoints",
      resources: [{ title: "REST API Design Best Practices", type: "article", url: "https://restfulapi.net/", duration: "6 hrs" }]
    },
    {
      skill: "Database Management",
      aliases: ["sql", "postgresql", "mysql", "sqlite", "mongodb", "database", "dbms"],
      priority: "high",
      reason: "Relational schema design, indexing, and query optimization",
      resources: [{ title: "PostgreSQL Tutorial", type: "guide", url: "https://www.postgresqltutorial.com/", duration: "10 hrs" }]
    },
    {
      skill: "React.js",
      aliases: ["react", "react.js", "reactjs", "next.js"],
      priority: "high",
      reason: "Modern component-based frontend UI framework",
      resources: [{ title: "React Official Learn Docs", type: "guide", url: "https://react.dev/learn", duration: "14 hrs" }]
    },
    {
      skill: "Docker",
      aliases: ["docker", "containerization"],
      priority: "medium",
      reason: "Containerization for consistent dev and production builds",
      resources: [{ title: "Docker Getting Started", type: "guide", url: "https://docs.docker.com/get-started/", duration: "8 hrs" }]
    },
    {
      skill: "AWS Deployment",
      aliases: ["aws", "gcp", "azure", "cloud", "vercel", "deployment"],
      priority: "medium",
      reason: "Cloud hosting, CI/CD, and production deployment",
      resources: [{ title: "AWS Cloud Practitioner Essentials", type: "course", url: "https://aws.amazon.com/training/", duration: "10 hrs" }]
    }
  ],
  fullstack: [
    {
      skill: "React / Next.js",
      aliases: ["react", "next.js", "nextjs"],
      priority: "critical",
      reason: "Modern component & SSR frontend framework",
      resources: [{ title: "Next.js App Router Docs", type: "guide", url: "https://nextjs.org/docs", duration: "12 hrs" }]
    },
    {
      skill: "Node.js / Express",
      aliases: ["node.js", "nodejs", "express"],
      priority: "critical",
      reason: "Server-side JavaScript runtime and API framework",
      resources: [{ title: "Express.js Guide", type: "guide", url: "https://expressjs.com/", duration: "8 hrs" }]
    },
    {
      skill: "TypeScript",
      aliases: ["typescript", "ts"],
      priority: "critical",
      reason: "Type safety across full-stack codebases",
      resources: [{ title: "TypeScript Handbook", type: "guide", url: "https://www.typescriptlang.org/docs/", duration: "8 hrs" }]
    },
    {
      skill: "Database Management (SQL/NoSQL)",
      aliases: ["sql", "postgresql", "mysql", "mongodb", "drizzle", "prisma"],
      priority: "high",
      reason: "Data modeling, migrations, and query performance",
      resources: [{ title: "PostgreSQL Tutorial", type: "guide", url: "https://www.postgresqltutorial.com/", duration: "10 hrs" }]
    },
    {
      skill: "Redis Caching",
      aliases: ["redis", "caching"],
      priority: "high",
      reason: "Low-latency caching and rate limiting",
      resources: [{ title: "Redis University", type: "course", url: "https://redis.io/learn/", duration: "6 hrs" }]
    },
    {
      skill: "Docker & CI/CD",
      aliases: ["docker", "ci/cd", "github actions"],
      priority: "medium",
      reason: "Automated testing and containerized deployment",
      resources: [{ title: "Docker Get Started", type: "guide", url: "https://docs.docker.com/get-started/", duration: "8 hrs" }]
    }
  ],
  java_backend: [
    {
      skill: "Core Java & OOP",
      aliases: ["java", "core java", "oop"],
      priority: "critical",
      reason: "Strong concurrency, collections, and OOP mastery",
      resources: [{ title: "Java Tutorials", type: "guide", url: "https://dev.java/learn/", duration: "12 hrs" }]
    },
    {
      skill: "Spring Boot & Microservices",
      aliases: ["spring boot", "spring", "microservices"],
      priority: "critical",
      reason: "Enterprise Java backend & distributed services",
      resources: [{ title: "Spring Boot Guides", type: "guide", url: "https://spring.io/guides", duration: "15 hrs" }]
    },
    {
      skill: "REST APIs & Security",
      aliases: ["rest api", "rest apis", "jwt", "spring security"],
      priority: "critical",
      reason: "Secure, scalable API endpoints",
      resources: [{ title: "Spring Security Architecture", type: "article", url: "https://spring.io/guides/topicals/spring-security-architecture", duration: "8 hrs" }]
    },
    {
      skill: "SQL & JPA/Hibernate",
      aliases: ["sql", "mysql", "postgresql", "hibernate", "jpa"],
      priority: "high",
      reason: "ORM mapping and query tuning",
      resources: [{ title: "Hibernate ORM Docs", type: "guide", url: "https://hibernate.org/orm/documentation/", duration: "8 hrs" }]
    },
    {
      skill: "Redis & Kafka",
      aliases: ["redis", "kafka", "rabbitmq"],
      priority: "medium",
      reason: "Event-driven messaging and caching",
      resources: [{ title: "Apache Kafka Quickstart", type: "guide", url: "https://kafka.apache.org/quickstart", duration: "8 hrs" }]
    },
    {
      skill: "Docker & Kubernetes",
      aliases: ["docker", "kubernetes"],
      priority: "medium",
      reason: "Containerized backend deployment",
      resources: [{ title: "Docker Get Started", type: "guide", url: "https://docs.docker.com/get-started/", duration: "8 hrs" }]
    }
  ],
  frontend: [
    {
      skill: "JavaScript & TypeScript",
      aliases: ["javascript", "typescript", "es6"],
      priority: "critical",
      reason: "Core language and static typing for large UIs",
      resources: [{ title: "TypeScript Handbook", type: "guide", url: "https://www.typescriptlang.org/docs/", duration: "10 hrs" }]
    },
    {
      skill: "React / Next.js",
      aliases: ["react", "next.js", "nextjs"],
      priority: "critical",
      reason: "Component architecture, hooks, and SSR",
      resources: [{ title: "React Learn", type: "guide", url: "https://react.dev/learn", duration: "12 hrs" }]
    },
    {
      skill: "State Management",
      aliases: ["redux", "zustand", "context"],
      priority: "high",
      reason: "Predictable client state across complex views",
      resources: [{ title: "Redux Toolkit Docs", type: "guide", url: "https://redux-toolkit.js.org/", duration: "6 hrs" }]
    },
    {
      skill: "Tailwind CSS & Accessibility",
      aliases: ["tailwind", "css", "accessibility", "a11y"],
      priority: "high",
      reason: "Responsive, accessible UI engineering",
      resources: [{ title: "Tailwind CSS Docs", type: "guide", url: "https://tailwindcss.com/docs", duration: "6 hrs" }]
    },
    {
      skill: "Testing (Jest / Playwright)",
      aliases: ["jest", "vitest", "playwright", "cypress", "testing"],
      priority: "medium",
      reason: "Unit and end-to-end UI reliability",
      resources: [{ title: "Playwright Docs", type: "guide", url: "https://playwright.dev/", duration: "8 hrs" }]
    }
  ],
  backend: [
    {
      skill: "Python / Node.js / Go",
      aliases: ["python", "fastapi", "django", "node.js", "go"],
      priority: "critical",
      reason: "Core backend programming language & framework",
      resources: [{ title: "FastAPI Tutorial", type: "guide", url: "https://fastapi.tiangolo.com/", duration: "10 hrs" }]
    },
    {
      skill: "REST APIs & Auth",
      aliases: ["rest api", "rest apis", "jwt", "oauth"],
      priority: "critical",
      reason: "API contracts, authentication, and rate limiting",
      resources: [{ title: "REST API Tutorial", type: "article", url: "https://restfulapi.net/", duration: "6 hrs" }]
    },
    {
      skill: "PostgreSQL & Indexing",
      aliases: ["postgresql", "sql", "mysql", "mongodb"],
      priority: "high",
      reason: "Relational persistence and query optimization",
      resources: [{ title: "Use The Index, Luke", type: "guide", url: "https://use-the-index-luke.com/", duration: "8 hrs" }]
    },
    {
      skill: "System Design & Caching",
      aliases: ["redis", "system design", "caching", "kafka"],
      priority: "high",
      reason: "Scalability, caching, and async queues",
      resources: [{ title: "System Design Primer", type: "github", url: "https://github.com/donnemartin/system-design-primer", duration: "18 hrs" }]
    },
    {
      skill: "Docker & Linux",
      aliases: ["docker", "linux", "ci/cd"],
      priority: "medium",
      reason: "Server operations and containerization",
      resources: [{ title: "Docker Get Started", type: "guide", url: "https://docs.docker.com/get-started/", duration: "8 hrs" }]
    }
  ],
  aiml: [
    {
      skill: "Python & NumPy/Pandas",
      aliases: ["python", "numpy", "pandas"],
      priority: "critical",
      reason: "Data processing and numerical computing",
      resources: [{ title: "Pandas User Guide", type: "guide", url: "https://pandas.pydata.org/docs/", duration: "10 hrs" }]
    },
    {
      skill: "Scikit-learn & ML Algorithms",
      aliases: ["scikit-learn", "sklearn", "machine learning"],
      priority: "critical",
      reason: "Classical ML modeling, evaluation, and feature engineering",
      resources: [{ title: "Scikit-learn Tutorials", type: "guide", url: "https://scikit-learn.org/stable/tutorial/", duration: "12 hrs" }]
    },
    {
      skill: "Deep Learning (PyTorch / TensorFlow)",
      aliases: ["pytorch", "tensorflow", "deep learning"],
      priority: "high",
      reason: "Neural network architectures and training",
      resources: [{ title: "PyTorch Tutorials", type: "guide", url: "https://pytorch.org/tutorials/", duration: "14 hrs" }]
    },
    {
      skill: "LLM / RAG & Vector Databases",
      aliases: ["llm", "rag", "langchain", "vector", "nlp"],
      priority: "high",
      reason: "Modern generative AI application engineering",
      resources: [{ title: "Hugging Face NLP Course", type: "course", url: "https://huggingface.co/learn/nlp-course", duration: "12 hrs" }]
    },
    {
      skill: "MLOps & Model Deployment",
      aliases: ["docker", "fastapi", "mlops", "aws"],
      priority: "medium",
      reason: "Serving models reliably in production",
      resources: [{ title: "Made With ML", type: "course", url: "https://madewithml.com/", duration: "10 hrs" }]
    }
  ],
  devops: [
    {
      skill: "Linux & Shell Scripting",
      aliases: ["linux", "bash", "shell"],
      priority: "critical",
      reason: "OS internals, networking, and automation",
      resources: [{ title: "Linux Journey", type: "guide", url: "https://linuxjourney.com/", duration: "10 hrs" }]
    },
    {
      skill: "Docker & Kubernetes",
      aliases: ["docker", "kubernetes", "k8s"],
      priority: "critical",
      reason: "Containerization and cluster orchestration",
      resources: [{ title: "Kubernetes Basics", type: "guide", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/", duration: "14 hrs" }]
    },
    {
      skill: "CI/CD Pipelines",
      aliases: ["ci/cd", "github actions", "jenkins", "gitlab ci"],
      priority: "critical",
      reason: "Automated build, test, and deployment pipelines",
      resources: [{ title: "GitHub Actions Docs", type: "guide", url: "https://docs.github.com/actions", duration: "8 hrs" }]
    },
    {
      skill: "AWS & Terraform (IaC)",
      aliases: ["aws", "terraform", "gcp", "azure", "iac"],
      priority: "high",
      reason: "Cloud infrastructure as code",
      resources: [{ title: "Terraform Tutorials", type: "guide", url: "https://developer.hashicorp.com/terraform/tutorials", duration: "10 hrs" }]
    },
    {
      skill: "Monitoring (Prometheus / Grafana)",
      aliases: ["prometheus", "grafana", "monitoring"],
      priority: "medium",
      reason: "Observability, alerting, and log aggregation",
      resources: [{ title: "Prometheus Getting Started", type: "guide", url: "https://prometheus.io/docs/prometheus/latest/getting_started/", duration: "6 hrs" }]
    }
  ],
  data: [
    {
      skill: "SQL & Window Functions",
      aliases: ["sql", "mysql", "postgresql"],
      priority: "critical",
      reason: "Complex analytical queries and joins",
      resources: [{ title: "Mode SQL Tutorial", type: "guide", url: "https://mode.com/sql-tutorial/", duration: "10 hrs" }]
    },
    {
      skill: "Python (Pandas / NumPy)",
      aliases: ["python", "pandas", "numpy"],
      priority: "critical",
      reason: "Data cleaning and exploratory analysis",
      resources: [{ title: "Pandas User Guide", type: "guide", url: "https://pandas.pydata.org/docs/", duration: "10 hrs" }]
    },
    {
      skill: "BI Visualization (Tableau / Power BI)",
      aliases: ["tableau", "power bi", "powerbi"],
      priority: "high",
      reason: "Executive dashboards and KPI storytelling",
      resources: [{ title: "Tableau Free Training", type: "course", url: "https://www.tableau.com/learn/training", duration: "8 hrs" }]
    },
    {
      skill: "Statistics & A/B Testing",
      aliases: ["statistics", "statistical", "a/b testing"],
      priority: "high",
      reason: "Hypothesis testing and metric interpretation",
      resources: [{ title: "Khan Academy Statistics", type: "course", url: "https://www.khanacademy.org/math/statistics-probability", duration: "10 hrs" }]
    }
  ],
  sde: [
    {
      skill: "Data Structures & Algorithms",
      aliases: ["dsa", "data structures", "algorithms", "leetcode"],
      priority: "critical",
      reason: "Primary filter in campus & SDE coding rounds",
      resources: [{ title: "NeetCode Roadmap", type: "guide", url: "https://neetcode.io/roadmap", duration: "20 hrs" }]
    },
    {
      skill: "OOP & Core CS (DBMS / OS)",
      aliases: ["oop", "dbms", "os", "operating systems"],
      priority: "critical",
      reason: "Core computer science interview fundamentals",
      resources: [{ title: "CS Fundamentals Guide", type: "article", url: "https://www.geeksforgeeks.org/operating-systems/", duration: "12 hrs" }]
    },
    {
      skill: "System Design Basics",
      aliases: ["system design", "lld", "hld"],
      priority: "high",
      reason: "Low-level and scalable architecture design",
      resources: [{ title: "System Design Primer", type: "github", url: "https://github.com/donnemartin/system-design-primer", duration: "15 hrs" }]
    },
    {
      skill: "SQL & REST APIs",
      aliases: ["sql", "rest api", "rest apis", "git"],
      priority: "medium",
      reason: "Practical project & backend readiness",
      resources: [{ title: "SQLBolt Interactive", type: "guide", url: "https://sqlbolt.com/", duration: "5 hrs" }]
    }
  ]
};

function getRoleKey(targetRole = "") {
  const r = targetRole.toLowerCase();
  if (r.includes("python") && r.includes("full")) return "python_fullstack";
  if (r.includes("python")) return "python_fullstack";
  if (r.includes("java")) return "java_backend";
  if (r.includes("frontend")) return "frontend";
  if (r.includes("backend")) return "backend";
  if (r.includes("full stack") || r.includes("fullstack")) return "fullstack";
  if (r.includes("ai") || r.includes("ml")) return "aiml";
  if (r.includes("devops")) return "devops";
  if (r.includes("data")) return "data";
  return "sde";
}

function parseUserSkills(currentSkills = "") {
  return currentSkills
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function analyzeSkillGapDeterministically(currentSkills, targetRole = "Full Stack Developer", targetCompany = "") {
  const rawTokens = parseUserSkills(currentSkills);
  const lowerFull = currentSkills.toLowerCase();
  const roleKey = getRoleKey(targetRole);
  const requirements = ROLE_SKILL_MATRIX[roleKey] || ROLE_SKILL_MATRIX.sde;

  const strongSkills = [];
  const developingSkills = [];
  const missingSkills = [];

  for (const req of requirements) {
    const matchedToken = rawTokens.find((tok) => {
      const lt = tok.toLowerCase();
      return req.aliases.some((alias) => lt.includes(alias));
    }) || (req.aliases.some((alias) => lowerFull.includes(alias)) ? req.skill : null);

    if (matchedToken) {
      const isBasic = /\b(basic|basics|beginner|learning|intro|fundamental)\b/i.test(matchedToken);
      if (isBasic) {
        developingSkills.push({
          skill: req.skill,
          level: "intermediate",
          note: `Listed as "${matchedToken}" — deepen production proficiency`
        });
      } else {
        strongSkills.push({
          skill: req.skill,
          level: "advanced",
          note: `Demonstrated via "${matchedToken}"`
        });
      }
    } else {
      missingSkills.push({
        skill: req.skill,
        priority: req.priority,
        reason: req.reason,
        currentLevel: "beginner",
        requiredLevel: req.priority === "critical" ? "advanced" : "intermediate",
        resources: req.resources
      });
    }
  }

  // Sort missingSkills: critical -> high -> medium
  const rank = { critical: 0, high: 1, medium: 2, low: 3 };
  missingSkills.sort((a, b) => (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3));

  const total = requirements.length || 1;
  const weightedEarned = strongSkills.length * 1.0 + developingSkills.length * 0.55;
  const readinessScore = Math.max(15, Math.min(95, Math.round((weightedEarned / total) * 100)));

  const timeToReady =
    readinessScore >= 80 ? "1-2 weeks" :
    readinessScore >= 60 ? "3-4 weeks" :
    readinessScore >= 40 ? "4-6 weeks" : "6-8 weeks";

  const topMissingNames = missingSkills.slice(0, 4).map((m) => m.skill);
  const companySuffix = targetCompany ? ` for ${targetCompany}` : "";

  const learningPath = [
    {
      week: "1",
      focus: topMissingNames[0] ? `Close Critical Gap: ${topMissingNames[0]}` : "Core Language & DSA Mastery",
      tasks: [
        topMissingNames[0] ? `Complete hands-on tutorials and build a mini-module using ${topMissingNames[0]}` : `Deepen core ${targetRole} fundamentals`,
        "Solve 15 targeted Medium DSA problems in the LeetCode Arena"
      ],
      milestone: topMissingNames[0] ? `Working ${topMissingNames[0]} prototype` : "15 DSA problems solved"
    },
    {
      week: "2",
      focus: topMissingNames[1] ? `Core Integration: ${topMissingNames[1]}` : "APIs, Databases & Testing",
      tasks: [
        topMissingNames[1] ? `Implement production patterns for ${topMissingNames[1]} with validation & error handling` : "Optimize SQL queries, indexing, and API security",
        developingSkills[0] ? `Level up ${developingSkills[0].skill} from basic to production-ready` : "Write unit & integration tests for core endpoints"
      ],
      milestone: "End-to-end API & database integration"
    },
    {
      week: "3",
      focus: topMissingNames[2] ? `Stack Expansion: ${topMissingNames[2]}` : "System Design & Containerization",
      tasks: [
        topMissingNames[2] ? `Build and connect ${topMissingNames[2]} into your portfolio project` : "Containerize your application with Docker",
        topMissingNames[3] ? `Practice deployment & tooling with ${topMissingNames[3]}` : "Review caching, load balancing, and scalability patterns"
      ],
      milestone: "Deployed full-featured portfolio project"
    },
    {
      week: "4",
      focus: `Mock Interviews & Placement Readiness${companySuffix}`,
      tasks: [
        `Complete 3 Adaptive AI Mock Interviews for ${targetRole} on PREP-AI`,
        "Refine STAR behavioral stories and resume bullet quantification"
      ],
      milestone: "Score 85+ on PREP-AI Mock Interview"
    }
  ];

  const topProjects = [
    `Production ${targetRole} Capstone integrating ${topMissingNames.slice(0, 2).join(" & ") || "REST APIs & PostgreSQL"}`,
    `Full-stack Portfolio App with authentication, automated testing, and cloud deployment`
  ];

  const certifications =
    roleKey.includes("python") ? ["PCAP – Certified Associate in Python Programming", "AWS Certified Developer Associate"] :
    roleKey === "devops" ? ["AWS Certified DevOps Engineer", "Certified Kubernetes Administrator (CKA)"] :
    ["AWS Certified Developer Associate", "Docker Certified Associate"];

  const summary =
    missingSkills.length === 0
      ? `Excellent alignment for ${targetRole}${companySuffix} (${readinessScore}% ready). Focus on timed mock interviews and system design polish.`
      : `You are ${readinessScore}% ready for ${targetRole}${companySuffix}. Prioritizing ${topMissingNames.slice(0, 3).join(", ")} will close your highest-impact gaps.`;

  return {
    readinessScore,
    timeToReady,
    analysisMode: "heuristic",
    strongSkills,
    developingSkills,
    missingSkills,
    learningPath,
    topProjects,
    certifications,
    summary
  };
}
