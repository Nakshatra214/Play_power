"use client";

import { useState, useRef } from "react";
import { Navbar } from "@/components/listing/Navbar";
import { UserProfile } from "@/lib/auth/server";
import { Camera, Trash2, CheckCircle2, AlertCircle, Loader2, ShieldCheck, Calendar } from "lucide-react";

interface ProfileClientProps {
  initialProfile: UserProfile;
}

export function ProfileClient({ initialProfile }: ProfileClientProps) {
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [fullName, setFullName] = useState(initialProfile.fullName || "");
  const [phone, setPhone] = useState(initialProfile.phone || "");
  const [bio, setBio] = useState(initialProfile.bio || "");

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          bio: bio.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to update profile.");
      }

      setProfile(data.profile);
      setSuccessMessage("Profile updated successfully.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving profile.";
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setErrorMessage("Please upload a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Avatar file size must not exceed 5MB.");
      return;
    }

    setIsUploadingAvatar(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to upload avatar.");
      }

      setProfile((prev) => ({ ...prev, avatarUrl: data.avatarUrl }));
      setSuccessMessage("Avatar updated successfully.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error uploading avatar.";
      setErrorMessage(msg);
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemoveAvatar = async () => {
    if (!confirm("Are you sure you want to remove your profile photo?")) return;

    setIsUploadingAvatar(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/profile/avatar", {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message || "Failed to remove avatar.");
      }

      setProfile((prev) => ({ ...prev, avatarUrl: null }));
      setSuccessMessage("Profile photo removed.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error removing avatar.";
      setErrorMessage(msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "Recently";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">
      <Navbar />

      <main className="max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-1">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
            Account Profile
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your personal profile details and public identity on the marketplace.
          </p>
        </div>

        {/* Feedback Banners */}
        {successMessage && (
          <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 text-red-800 text-sm font-medium">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Left Column: Avatar & Quick Info */}
          <div className="md:col-span-1 flex flex-col items-center p-6 bg-white border border-gray-200 rounded-2xl shadow-sm text-center">
            <div className="relative group mb-4">
              <div className="w-32 h-32 rounded-full overflow-hidden bg-gray-100 border-2 border-gray-200 flex items-center justify-center">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-4xl font-bold text-gray-400">
                    {profile.fullName.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              {/* Upload Overlay Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer disabled:opacity-50"
                aria-label="Upload new photo"
              >
                {isUploadingAvatar ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <Camera className="w-6 h-6" />
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarFileChange}
              />
            </div>

            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-50"
              >
                Change photo
              </button>
              {profile.avatarUrl && (
                <>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar}
                    className="text-xs font-semibold text-gray-500 hover:text-red-600 flex items-center gap-1 disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                </>
              )}
            </div>

            <h2 className="text-lg font-bold text-gray-900">{profile.fullName}</h2>
            
            <div className="mt-2 flex items-center gap-1.5 px-3 py-1 bg-gray-100 rounded-full text-xs font-semibold text-gray-700 uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-gray-600" />
              <span>{profile.role}</span>
              {profile.isSuperhost && <span className="text-rose-600">· Superhost</span>}
            </div>

            <div className="mt-4 pt-4 border-t border-gray-100 w-full flex items-center justify-center gap-2 text-xs text-gray-500">
              <Calendar className="w-4 h-4 text-gray-400" />
              <span>Joined {memberSince}</span>
            </div>
          </div>

          {/* Right Column: Edit Profile Form */}
          <div className="md:col-span-2 bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h3 className="text-lg font-bold text-gray-900 mb-6">Profile Details</h3>

            <form onSubmit={handleSave} className="space-y-6">
              <div>
                <label
                  htmlFor="fullName"
                  className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2"
                >
                  Full Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-black text-sm font-medium text-gray-900"
                  placeholder="e.g. John Doe"
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2"
                >
                  Phone Number (Optional)
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-black text-sm font-medium text-gray-900"
                  placeholder="e.g. +1 (555) 000-0000"
                />
              </div>

              <div>
                <label
                  htmlFor="bio"
                  className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2"
                >
                  About You (Bio)
                </label>
                <textarea
                  id="bio"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-black text-sm font-medium text-gray-900 resize-none"
                  placeholder="Tell hosts and guests a little about yourself, your travels, and interests..."
                />
                <div className="text-right text-[11px] text-gray-400 mt-1">
                  {bio.length} / 1000 characters
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 bg-black hover:bg-gray-800 disabled:bg-gray-400 text-white rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSaving ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
