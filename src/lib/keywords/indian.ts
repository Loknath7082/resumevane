/**
 * Indian Market Base Keywords
 * Used for keyword matching in the Indian tech job market
 * These are the base keywords that the GCC pack augments (not replaces)
 */

export const INDIAN_KEYWORDS = [
  // Compensation terms
  'CTC', 'LPA', 'lakhs', 'per annum', 'per month', 'monthly', 'annual',
  'base salary', 'gross', 'net', 'take home', 'in-hand', 'package',
  'hike', 'increment', 'appraisal', 'bonus', 'variable', 'performance bonus',
  'stock options', 'ESOP', 'RSU', 'equity',

  // Experience & Employment
  'notice period', 'serving notice', 'immediate joiner', 'buyout', 'negotiable',
  'fresher', 'experienced', 'entry level', 'mid level', 'senior', 'lead', 'principal',
  'intern', 'trainee', 'probation', 'contract', 'full-time', 'part-time', 'freelance',
  'remote', 'hybrid', 'onsite', 'work from home', 'WFH',

  // Education
  'B.Tech', 'M.Tech', 'B.E.', 'M.E.', 'MCA', 'BCA', 'B.Sc', 'M.Sc',
  'B.Com', 'M.Com', 'MBA', 'PGDM', 'PhD', 'doctorate',
  'IIT', 'NIT', 'IIIT', 'BITS', 'VIT', 'SRM', 'Manipal', 'DTU', 'NSIT',

  // Technical Skills - Languages
  'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'Golang', 'Rust',
  'PHP', 'Ruby', 'Swift', 'Kotlin', 'Scala', 'R', 'MATLAB', 'SQL', 'NoSQL',
  'HTML', 'CSS', 'SASS', 'LESS', 'GraphQL', 'REST', 'gRPC', 'WebSocket',

  // Technical Skills - Frontend
  'React', 'Vue', 'Angular', 'Svelte', 'Next.js', 'Nuxt', 'Remix', 'Astro',
  'Redux', 'MobX', 'Zustand', 'Recoil', 'Jotai', 'Context API',
  'Tailwind', 'Bootstrap', 'Material UI', 'Chakra UI', 'Ant Design',
  'Webpack', 'Vite', 'Rollup', 'esbuild', 'Turbopack',
  'Jest', 'Vitest', 'Cypress', 'Playwright', 'Testing Library',

  // Technical Skills - Backend
  'Node.js', 'Express', 'Fastify', 'NestJS', 'Koa', 'Hapi',
  'Spring Boot', 'Spring', 'Hibernate', 'JPA',
  'Django', 'Flask', 'FastAPI', 'Starlette',
  'ASP.NET', '.NET Core', 'Entity Framework',
  'Microservices', 'Monolith', 'Serverless', 'Lambda', 'Cloud Functions',

  // Technical Skills - Databases
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Cassandra', 'DynamoDB',
  'Elasticsearch', 'OpenSearch', 'InfluxDB', 'TimescaleDB',
  'Prisma', 'TypeORM', 'Sequelize', 'Mongoose', 'Drizzle',

  // Technical Skills - Cloud & DevOps
  'AWS', 'Azure', 'GCP', 'Google Cloud',
  'Docker', 'Kubernetes', 'K8s', 'Helm', 'Istio', 'Linkerd',
  'Terraform', 'Ansible', 'Chef', 'Puppet',
  'Jenkins', 'GitLab CI', 'GitHub Actions', 'CircleCI', 'Travis',
  'Prometheus', 'Grafana', 'Datadog', 'New Relic', 'Sentry',
  'Kafka', 'RabbitMQ', 'NATS', 'gRPC', 'Protocol Buffers',

  // Technical Skills - Architecture
  'System Design', 'Distributed Systems', 'Scalability', 'High Availability',
  'Load Balancing', 'Caching', 'CDN', 'Message Queues', 'Event Sourcing',
  'CQRS', 'Domain Driven Design', 'Clean Architecture', 'Hexagonal Architecture',

  // Indian Market Specific
  'CTC', 'LPA', 'notice period', 'serving notice', 'immediate',
  'product company', 'service company', 'startup', 'unicorn', 'MAANG', 'FAANG',
  'TCS', 'Infosys', 'Wipro', 'HCL', 'Tech Mahindra', 'Cognizant', 'Capgemini',
  'Accenture', 'Deloitte', 'PwC', 'EY', 'KPMG',
  'Bangalore', 'Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Chennai', 'Delhi', 'Gurgaon', 'Noida', 'Kolkata',
  'NCR', 'remote', 'relocation', 'visa', 'work permit',

  // Soft Skills
  'communication', 'leadership', 'teamwork', 'problem solving', 'analytical',
  'agile', 'scrum', 'kanban', 'sprint', 'retrospective', 'standup',
  'mentoring', 'code review', 'documentation', 'testing', 'debugging',
  'stakeholder management', 'cross-functional', 'ownership', 'accountability',
];

// Export as readonly for type safety
export type IndianKeyword = typeof INDIAN_KEYWORDS[number];