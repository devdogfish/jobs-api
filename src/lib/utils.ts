import type { MasterResume } from "../types/resume.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { compileTemplate } from "./typst.js";

// Contact parts that become links; https and LinkedIn links carry an external-link icon.
const contactLinks: Array<[RegExp, (match: string) => string, boolean]> = [
  [/^[\d\w\s.]+,\s*Halifax$/, () => "https://maps.app.goo.gl/bEP4bdKxtqGBnx3a8", false],
  [/^\S+@\S+\.\S+$/, email => `mailto:${email}`, false],
  [/^\+1 \(\d{3}\) \d{3}-\d{4}$/, phone => `tel:${phone.replace(/\D/g, "")}`, false],
  [/^https:\/\/\S+$/, url => url, true],
  [/^\/in\/\w+$/, path => `https://www.linkedin.com${path}`, true],
];

// Renders src/templates/legacy-resume.typ (POST /create-resume).
export async function generateResumePDFBuffer(data: MasterResume): Promise<Buffer> {
  const contact = data.contact.split("|").map(part => part.trim()).map(text => {
    const match = contactLinks.find(([pattern]) => pattern.test(text));
    return { text, link: match ? match[1](text) : null, icon: match?.[2] ?? false };
  });
  const projects = data.projects.map(project => ({
    ...project,
    link: project.link && (project.link.startsWith("http") ? project.link : `https://${project.link}`),
  }));
  return compileTemplate("legacy-resume", { resume: { ...data, contact, projects } });
}

// Upload PDF to Supabase Storage and return signed URL
export async function uploadPDFToSupabase(
  supabase: SupabaseClient,
  bucketName: string,
  pdfBuffer: Buffer,
  filename: string,
): Promise<{ id: string; path: string; signedUrl: string }> {
  const filePath = `${Date.now()}_${filename}`;

  // Upload the file
  const { data, error } = await supabase.storage
    .from(bucketName)
    .upload(filePath, pdfBuffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (error) {
    console.error("Supabase upload error:", error);
    throw new Error(`Failed to upload to Supabase: ${error.message}`);
  }

  // Create a signed URL that expires in 1 hour (3600 seconds)
  const { data: signedData, error: signedError } = await supabase.storage
    .from(bucketName)
    .createSignedUrl(filePath, 3600);

  if (signedError) {
    throw new Error(`Failed to create signed URL: ${signedError.message}`);
  }

  return {
    id: data.id,
    path: data.path,
    signedUrl: signedData.signedUrl,
  };
}
