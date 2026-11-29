// Curated queue of well-known open-source security tools. The daily tools job takes the next one
// that isn't in the directory yet and builds its page from the project's own GitHub README.
// To add more tools later, just append to this list.
export interface ToolCandidate {
  repo: string; // GitHub "owner/name"
  category: string; // must match a name in lib/toolCategories.ts
  slug?: string; // optional URL slug (defaults to the repo name)
  name?: string; // optional display name (defaults to the repo name)
}

export const TOOL_CANDIDATES: ToolCandidate[] = [
  { repo: "projectdiscovery/nuclei", category: "Vulnerability Scanning", name: "Nuclei" },
  { repo: "gitleaks/gitleaks", category: "Vulnerability Scanning", name: "Gitleaks" },
  { repo: "semgrep/semgrep", category: "Web Application Security", name: "Semgrep" },
  { repo: "ffuf/ffuf", category: "Web Application Security", name: "ffuf" },
  { repo: "OJ/gobuster", category: "Web Application Security", name: "Gobuster" },
  { repo: "OISF/suricata", category: "Network Security", name: "Suricata" },
  { repo: "zeek/zeek", category: "Network Security", name: "Zeek" },
  { repo: "wazuh/wazuh", category: "SIEM & SOC", name: "Wazuh" },
  { repo: "CISOfy/lynis", category: "Password/Security Auditing", name: "Lynis" },
  { repo: "hashcat/hashcat", category: "Password/Security Auditing", name: "Hashcat" },
  { repo: "openwall/john", category: "Password/Security Auditing", name: "John the Ripper", slug: "john-the-ripper" },
  { repo: "volatilityfoundation/volatility3", category: "Digital Forensics", name: "Volatility 3", slug: "volatility3" },
  { repo: "sleuthkit/autopsy", category: "Digital Forensics", name: "Autopsy" },
  { repo: "NationalSecurityAgency/ghidra", category: "Malware Analysis", name: "Ghidra" },
  { repo: "Cisco-Talos/clamav", category: "Malware Analysis", name: "ClamAV" },
  { repo: "gchq/CyberChef", category: "Cryptography", name: "CyberChef" },
  { repo: "owasp-amass/amass", category: "Reconnaissance & OSINT", name: "OWASP Amass", slug: "amass" },
  { repo: "laramies/theHarvester", category: "Reconnaissance & OSINT", name: "theHarvester" },
  { repo: "aquasecurity/kube-bench", category: "Container/Kubernetes Security", name: "kube-bench" },
  { repo: "falcosecurity/falco", category: "Container/Kubernetes Security", name: "Falco" },
  { repo: "anchore/grype", category: "Container/Kubernetes Security", name: "Grype" },
  { repo: "anchore/syft", category: "Container/Kubernetes Security", name: "Syft" },
  { repo: "prowler-cloud/prowler", category: "Cloud Security", name: "Prowler" },
  { repo: "MISP/MISP", category: "Threat Intelligence", name: "MISP" },
  { repo: "sqlmapproject/sqlmap", category: "Web Application Security", name: "sqlmap" },
  { repo: "aircrack-ng/aircrack-ng", category: "Wireless Security", name: "Aircrack-ng" },
];

export const slugOf = (c: ToolCandidate) =>
  c.slug ?? c.repo.split("/")[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
