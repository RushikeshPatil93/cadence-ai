"use client";

import { Button } from "@/components/ui/button";
import { downloadSingleExcel } from "@/lib/excel";
import type { FlatExcelExport } from "@/types/outreach";

interface ExcelExportButtonProps {
  data: FlatExcelExport;
  prospectName: string;
}

export function ExcelExportButton({ data, prospectName }: ExcelExportButtonProps) {
  function handleDownload() {
    downloadSingleExcel(data, prospectName);
  }

  return (
    <Button onClick={handleDownload} className="bg-zinc-900 hover:bg-zinc-800">
      Download Excel
    </Button>
  );
}
