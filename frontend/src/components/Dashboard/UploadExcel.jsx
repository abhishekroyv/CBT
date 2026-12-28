import React, { useState } from "react";
import axios from "axios";

export default function ExcelQuestionUpload({ API_BASE_URL, onUploaded }) {
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [status, setStatus] = useState(null);

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!selectedFile) {
            setStatus({ type: "error", text: "Choose an .xlsx file first." });
            return;
        }

        const formData = new FormData();
        formData.append("file", selectedFile);

        setUploading(true);
        setStatus(null);

        try {
            const rawBase = (API_BASE_URL || "")
                .trim()
                .replace(/\/api\/?$/, "")
                .replace(/\/$/, "");
            const baseRoot =
                !rawBase || rawBase.includes(":5173")
                    ? "http://127.0.0.1:5000"
                    : rawBase;
            const res = await axios.post(
                `${baseRoot}/api/questions/upload-excel`,
                formData
            );
            setStatus({
                type: "success",
                text: `Imported ${res.data.questions_inserted} questions and ${res.data.options_inserted} options.`,
            });
            setSelectedFile(null);
            if (onUploaded) onUploaded(res.data);
        } catch (err) {
            const detailList = err.response?.data?.details;
            const msg =
                err.response?.data?.error || "Failed to upload Excel file.";
            setStatus({
                type: "error",
                text: detailList ? `${msg} (${detailList.join(" ")})` : msg,
            });
        } finally {
            setUploading(false);
        }
    };

    return (
        <form
            onSubmit={handleUpload}
            style={{
                display: "flex",
                gap: "12px",
                alignItems: "center",
                flexWrap: "wrap",
            }}
        >
            <input
                type="file"
                accept=".xlsx"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
            <button type="submit" disabled={uploading}>
                {uploading ? "Uploading..." : "Upload Excel"}
            </button>
            {status && (
                <span
                    style={{
                        color: status.type === "error" ? "#dc2626" : "#16a34a",
                    }}
                >
                    {status.text}
                </span>
            )}
        </form>
    );
}
