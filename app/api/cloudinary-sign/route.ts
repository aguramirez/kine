import { NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { CLOUDINARY_H264_EAGER_TRANSFORM } from "@/lib/cloudinary-video";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const folder = body?.folder || "kineapp_ejercicios";
    const resourceType = body?.resourceType;

    // The timestamp is required for the signature
    const timestamp = Math.round(new Date().getTime() / 1000);

    const paramsToSign: Record<string, string | number> = {
      timestamp,
      folder,
    };

    // Para videos, pre-generar automáticamente versión MP4 H.264 720p universal en segundo plano
    if (resourceType === "video") {
      paramsToSign.eager = CLOUDINARY_H264_EAGER_TRANSFORM;
      paramsToSign.eager_async = "true";
    }

    // Calculate signature using Cloudinary SDK
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      process.env.CLOUDINARY_API_SECRET as string
    );

    return NextResponse.json({
      timestamp,
      signature,
      cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
      ...(resourceType === "video"
        ? {
            eager: CLOUDINARY_H264_EAGER_TRANSFORM,
            eagerAsync: "true",
          }
        : {}),
    });
  } catch (error) {
    console.error("Cloudinary Signature Error:", error);
    return NextResponse.json(
      { error: "No se pudo generar la firma para la subida al servidor." },
      { status: 500 }
    );
  }
}
