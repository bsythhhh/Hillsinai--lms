import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { CheckCircle2, XCircle, AlertTriangle, Award } from "lucide-react";
import { api } from "../services/api";

export default function VerifyCertificatePage() {
  const { certificateId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.verifyCertificatePublic(certificateId);
        setData({ ...(res?.data || {}), verificationStatus: res?.verificationStatus || "Invalid" });
      } catch (err) {
        setError(err?.response?.data?.message || "Certificate verification failed.");
      } finally {
        setLoading(false);
      }
    })();
  }, [certificateId]);

  const status = data?.verificationStatus || "Invalid";
  const isVerified = status === "Verified";
  const isRevoked = status === "Revoked";

  return (
    <div className="min-h-screen bg-[#F5F7F3] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#DCE3D7] shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#E6ECE2] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#1C241B] text-white flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#141E14]">HILLSINAI</div>
              <div className="text-xs text-[#6B7666]">Certificate Verification</div>
            </div>
          </div>
          <Link to="/" className="text-xs font-semibold text-[#5B7056] hover:underline">
            Home
          </Link>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-[#6B7666]">Verifying certificate...</div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3">
            <XCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="space-y-5">
            <div
              className={`p-4 rounded-2xl border flex items-center gap-3 ${
                isVerified
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : isRevoked
                  ? "bg-red-50 border-red-200 text-red-800"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              {isVerified ? (
                <CheckCircle2 className="w-6 h-6 shrink-0" />
              ) : isRevoked ? (
                <XCircle className="w-6 h-6 shrink-0" />
              ) : (
                <AlertTriangle className="w-6 h-6 shrink-0" />
              )}
              <div>
                <div className="font-bold text-sm">Status: {status}</div>
                <div className="text-xs opacity-90">
                  {isVerified
                    ? "This certificate is authentic and officially published by Hillsinai."
                    : isRevoked
                    ? "This certificate has been revoked and is no longer valid."
                    : "This certificate is not currently published or valid."}
                </div>
              </div>
            </div>

            {data?.certificateId && (
              <div className="bg-[#FAFBF9] rounded-2xl border border-[#E6ECE2] p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B7666]">Certificate ID</span>
                  <span className="font-mono font-semibold text-[#141E14]">{data.certificateId}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B7666]">Recipient</span>
                  <span className="font-semibold text-[#141E14]">{data.studentName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B7666]">Title</span>
                  <span className="font-semibold text-[#141E14] text-right">{data.title}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B7666]">Type</span>
                  <span className="text-[#141E14]">{data.certificateType}</span>
                </div>
                {data.courseName && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#6B7666]">Programme</span>
                    <span className="text-[#141E14] text-right">{data.courseName}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-[#6B7666]">Issue Date</span>
                  <span className="text-[#141E14]">
                    {data.issueDate ? new Date(data.issueDate).toLocaleDateString() : "—"}
                  </span>
                </div>
                {data.validUntil && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#6B7666]">Valid Until</span>
                    <span className="text-[#141E14]">
                      {new Date(data.validUntil).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
