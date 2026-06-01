import * as XLSX from "xlsx";
import type { FlatExcelExport, BatchSummary } from "@/types/outreach";

// Download a single-prospect Excel file
export function downloadSingleExcel(
  data: FlatExcelExport,
  prospectName: string
): void {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([data]);
  XLSX.utils.book_append_sheet(wb, ws, "Outreach");
  const date = new Date().toISOString().split("T")[0];
  const label = slugify(prospectName);
  XLSX.writeFile(wb, `outreach_${date}_${label}.xlsx`);
}

// Download a batch Excel file with Outreach + Summary sheets
export function downloadBatchExcel(
  rows: FlatExcelExport[],
  summary: BatchSummary,
  batchLabel: string
): void {
  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, wsData, "Outreach");
  const wsSummary = XLSX.utils.json_to_sheet([summary]);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Summary");
  const date = new Date().toISOString().split("T")[0];
  XLSX.writeFile(wb, `outreach_${date}_${slugify(batchLabel)}.xlsx`);
}

// Generate a blank template for the rep to fill in (called client-side)
export function downloadProspectTemplate(): void {
  const headers = [
    "Name",
    "Email",
    "Job Designation",
    "Current Company",
    "Tenure",
    "Total Companies",
    "About",
    "Latest Post",
    "2nd Latest Post",
    "3rd Latest Post",
    "LinkedIn URL",
    "SN URL",
    "Status",
    "Scraped At",
  ];

  const sampleRow: Record<string, string> = {
    Name: "Patrick Peters",
    Email: "patrick.peters@siemens.com",
    "Job Designation": "Head of SAP DevOps",
    "Current Company": "Siemens AG",
    Tenure: "26 yrs 9 mos",
    "Total Companies": "3",
    About: "SAP platform lead with focus on GRC, BTP, and DevSecOps practices.",
    "Latest Post": "[ORIGINAL - 3w] Shared thoughts on BTP migration complexity...",
    "2nd Latest Post": "[ORIGINAL - 2m] Keynote recap from SAP TechEd...",
    "3rd Latest Post": "",
    "LinkedIn URL": "https://www.linkedin.com/in/patrickpeters/",
    "SN URL": "",
    Status: "success",
    "Scraped At": new Date().toISOString().split("T")[0],
  };

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([sampleRow], { header: headers });

  // README sheet
  const readme = [
    {
      Field: "Name",
      Required: "Yes",
      Notes: "Full name including accents",
    },
    {
      Field: "Email",
      Required: "No",
      Notes: "Prospect's work email — used for HubSpot auto-send",
    },
    {
      Field: "Job Designation",
      Required: "Yes",
      Notes: "Title from LinkedIn profile",
    },
    {
      Field: "Current Company",
      Required: "Yes",
      Notes: "Company name as shown on LinkedIn",
    },
    {
      Field: "Tenure",
      Required: "No",
      Notes: "Format: '26 yrs 9 mos' or '4 yrs'",
    },
    {
      Field: "About",
      Required: "No",
      Notes: "LinkedIn About section text",
    },
    {
      Field: "Latest Post",
      Required: "No",
      Notes: "Format: [ORIGINAL - 3w] followed by post text",
    },
    {
      Field: "2nd Latest Post",
      Required: "No",
      Notes: "Same format as Latest Post",
    },
    {
      Field: "3rd Latest Post",
      Required: "No",
      Notes: "Same format as Latest Post",
    },
    {
      Field: "LinkedIn URL",
      Required: "No",
      Notes: "Full LinkedIn profile URL",
    },
    {
      Field: "Status",
      Required: "No",
      Notes: "Defaults to 'success' — leave blank",
    },
    {
      Field: "Scraped At",
      Required: "No",
      Notes: "Date scraped, defaults to today",
    },
    {
      Field: "Batch cap",
      Required: "—",
      Notes: "Maximum 10 rows per batch. Rows 11+ are ignored.",
    },
  ];
  const wsReadme = XLSX.utils.json_to_sheet(readme);
  XLSX.utils.book_append_sheet(wb, ws, "Prospects");
  XLSX.utils.book_append_sheet(wb, wsReadme, "_README");
  XLSX.writeFile(wb, "prospects-template.xlsx");
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
}
