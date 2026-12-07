import { NextResponse } from "next/server";
import {
  extractPdfTextAndLinksFromBase64,
  parseUploadedResumeFile,
} from "@/lib/ai-server";

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Expected multipart/form-data with a PDF file." },
        { status: 400 }
      );
    }

    const form = await request.formData();
    const uploaded = form.get("file");
    if (!(uploaded instanceof File) || uploaded.size === 0) {
      return NextResponse.json(
        { error: "PDF file is required." },
        { status: 400 }
      );
    }

    const parsed = await parseUploadedResumeFile(uploaded);
    if (parsed.inlineFile?.mimeType !== "application/pdf") {
      return NextResponse.json(
        { error: "Only PDF files are supported for link extraction." },
        { status: 415 }
      );
    }

    const { text, links } = extractPdfTextAndLinksFromBase64(
      parsed.inlineFile.base64Data
    );
    const cappedText = text.slice(0, 20000);

    return NextResponse.json({
      links,
      text: cappedText,
      textLength: cappedText.length,
    });
  } catch (err) {
    const status =
      typeof (err as { status?: number })?.status === "number"
        ? (err as { status: number }).status
        : 500;
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to extract links from PDF.",
      },
      { status }
    );
  }
}
