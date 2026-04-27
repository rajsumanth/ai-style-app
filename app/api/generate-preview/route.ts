import { NextRequest, NextResponse } from "next/server";
import { assertOpenAIKeyLoaded, generateExampleStylePreview } from "@/lib/aiStylePreviews";

export async function POST(request: NextRequest) {
  try {
    assertOpenAIKeyLoaded();
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "OPENAI_API_KEY is not available."
      },
      { status: 500 }
    );
  }

  const body = (await request.json()) as {
    portraitImage?: string;
  };

  if (!body.portraitImage) {
    return NextResponse.json({ error: "Portrait image is required." }, { status: 400 });
  }

  try {
    const result = await generateExampleStylePreview({
      portraitImage: body.portraitImage
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Preview generation failed."
      },
      { status: 500 }
    );
  }
}
