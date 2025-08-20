import { NextResponse } from "next/server"
import { getMongoClient } from "@/lib/mongodb"

// Collection name for storing dashboard clients
const COLLECTION = "clients"

export async function GET() {
  try {
    const client = await getMongoClient()
    const db = client.db(process.env.MONGODB_DB || "voicebot")
    const collection = db.collection(COLLECTION)

    const items = await collection
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray()

    return NextResponse.json({ ok: true, items }, { status: 200 })
  } catch (error) {
    console.error("Error fetching clients:", error)
    return NextResponse.json({ ok: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()

    // Basic validation for required fields
    if (!body || !body.id || !body.name || !body.webhookUrl) {
      return NextResponse.json({ ok: false, error: "Missing required fields" }, { status: 400 })
    }

    const client = await getMongoClient()
    const db = client.db(process.env.MONGODB_DB || "voicebot")
    const collection = db.collection(COLLECTION)

    // Upsert so repeated submissions don't create duplicates
    await collection.updateOne(
      { id: body.id },
      { $set: body },
      { upsert: true }
    )

    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (error) {
    console.error("Error creating client:", error)
    return NextResponse.json({ ok: false, error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")
    if (!id) {
      return NextResponse.json({ ok: false, error: "Missing id" }, { status: 400 })
    }

    const client = await getMongoClient()
    const db = client.db(process.env.MONGODB_DB || "voicebot")
    const collection = db.collection(COLLECTION)

    await collection.deleteOne({ id })
    return NextResponse.json({ ok: true }, { status: 200 })
  } catch (error) {
    console.error("Error deleting client:", error)
    return NextResponse.json({ ok: false, error: "Internal Server Error" }, { status: 500 })
  }
}


