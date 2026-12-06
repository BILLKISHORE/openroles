"use client";

import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CvGuess } from "@/lib/scout/cv-parse";
import {
  EMPTY_PRIVATE,
  EMPTY_SHAREABLE,
  type PrivateProfile,
  type ProfileProblems,
  REMOTE_PREFERENCES,
  type ShareableProfile,
  parseSkills,
  profileProblems,
  sanitizePrivate,
  sanitizeShareable,
} from "@/lib/scout/profile";
import { STORAGE_KEYS, deleteAllCandidateData, useStoredValue } from "@/lib/scout/storage";

import { CvImport } from "./CvImport";

interface Draft {
  skills: string;
  years: string;
  location: string;
  remote_preference: string;
  needs_visa: boolean;
  salary_floor: string;
  name: string;
  email: string;
  phone: string;
}

const REMOTE_LABELS: Record<(typeof REMOTE_PREFERENCES)[number], string> = {
  any: "No preference",
  remote: "Remote only",
  hybrid: "Hybrid",
  onsite: "On-site",
};

function toDraft(shareable: ShareableProfile, personal: PrivateProfile): Draft {
  return {
    skills: shareable.skills.join(", "),
    years: shareable.years === null ? "" : String(shareable.years),
    location: shareable.location,
    remote_preference: shareable.remote_preference,
    needs_visa: shareable.needs_visa,
    salary_floor: shareable.salary_floor === null ? "" : String(shareable.salary_floor),
    ...personal,
  };
}

function fromDraft(draft: Draft): { shareable: ShareableProfile; personal: PrivateProfile } {
  return {
    shareable: sanitizeShareable({ ...draft, skills: parseSkills(draft.skills) }),
    personal: sanitizePrivate(draft),
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return (
    <p id={id} role="alert" className="min-h-5 text-sm font-medium text-destructive">
      {message ?? ""}
    </p>
  );
}

interface EditorProps {
  initialShareable: ShareableProfile;
  initialPrivate: PrivateProfile;
  onSave: (shareable: ShareableProfile, personal: PrivateProfile) => void;
}

function ProfileEditor({ initialShareable, initialPrivate, onSave }: EditorProps) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(initialShareable, initialPrivate));
  const [problems, setProblems] = useState<ProfileProblems>({});
  const [notice, setNotice] = useState("");

  function update<K extends keyof Draft>(field: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
    setNotice("");
  }

  function applyGuess(guess: CvGuess) {
    const current = fromDraft(draft);
    setDraft(toDraft({ ...current.shareable, ...guess.shareable }, { ...current.personal, ...guess.personal }));
    setNotice("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { shareable, personal } = fromDraft(draft);
    const found = profileProblems(shareable, personal);
    setProblems(found);
    if (Object.keys(found).length > 0) {
      setNotice("");
      return;
    }
    onSave(shareable, personal);
    setDraft(toDraft(shareable, personal));
    setNotice("Profile saved in this browser.");
  }

  function handleDelete() {
    deleteAllCandidateData();
    setDraft(toDraft(EMPTY_SHAREABLE, EMPTY_PRIVATE));
    setProblems({});
    setNotice("Your profile, comparison and shortlist were deleted from this browser.");
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <div className="lg:order-2 lg:self-start">
        <CvImport onGuess={applyGuess} />
      </div>
      <form onSubmit={handleSubmit} noValidate className="grid gap-14">
        <fieldset className="grid gap-5">
          <legend className="float-left mb-2 w-full font-heading text-4xl leading-none">Shared with companies you allow</legend>
          <p className="clear-both text-sm text-muted-foreground">
            Scout puts only these fields into a request, and only after you allow that company on a card.
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="skills">Skills</Label>
            <Input id="skills" value={draft.skills} onChange={(event) => update("skills", event.target.value)} placeholder="React, TypeScript, Node.js" aria-describedby="skills-hint skills-error" aria-invalid={problems.skills ? true : undefined} autoComplete="off" />
            <p id="skills-hint" className="text-sm text-muted-foreground">Separate skills with commas.</p>
            <FieldError id="skills-error" message={problems.skills} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="years">Years of experience</Label>
              <Input id="years" type="number" min={0} max={60} step={0.5} inputMode="decimal" value={draft.years} onChange={(event) => update("years", event.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="location">Location</Label>
              <Input id="location" value={draft.location} onChange={(event) => update("location", event.target.value)} placeholder="Chennai, India" maxLength={120} autoComplete="off" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="remote_preference">Remote preference</Label>
              <select id="remote_preference" value={draft.remote_preference} onChange={(event) => update("remote_preference", event.target.value)} className="h-12 rounded-none border-0 border-b-2 border-foreground bg-muted px-3 text-base focus-visible:bg-background">
                {REMOTE_PREFERENCES.map((option) => (
                  <option key={option} value={option}>{REMOTE_LABELS[option]}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="salary_floor">Salary floor (USD per year)</Label>
              <Input id="salary_floor" type="number" min={0} max={1000000} step={1000} inputMode="numeric" value={draft.salary_floor} onChange={(event) => update("salary_floor", event.target.value)} placeholder="80000" />
            </div>
          </div>
          <label className="flex items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={draft.needs_visa} onChange={(event) => update("needs_visa", event.target.checked)} className="size-5 accent-[var(--foreground)]" />
            I need visa sponsorship
          </label>
        </fieldset>

        <fieldset className="grid gap-5">
          <legend className="float-left mb-2 w-full font-heading text-4xl leading-none">Private: never sent by Scout</legend>
          <p className="clear-both text-sm text-muted-foreground">
            These stay in this browser as a note for you. No agent, company or AI model can read them. When you
            apply, you type your details into the company&apos;s own form.
          </p>
          <div className="grid items-start gap-5 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={draft.name} onChange={(event) => update("name", event.target.value)} autoComplete="name" maxLength={120} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={draft.email} onChange={(event) => update("email", event.target.value)} autoComplete="email" maxLength={120} aria-describedby="email-error" aria-invalid={problems.email ? true : undefined} />
              <FieldError id="email-error" message={problems.email} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" type="tel" value={draft.phone} onChange={(event) => update("phone", event.target.value)} autoComplete="tel" maxLength={40} />
            </div>
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" size="lg">Save profile</Button>
          <Button type="button" size="lg" variant="link" onClick={handleDelete}>Delete my data</Button>
          <p role="status" className="text-sm font-medium">{notice}</p>
        </div>
      </form>
    </div>
  );
}

export function ProfileForm() {
  const shareable = useStoredValue(STORAGE_KEYS.shareableProfile, sanitizeShareable);
  const personal = useStoredValue(STORAGE_KEYS.privateProfile, sanitizePrivate);

  if (!shareable.isLoaded || !personal.isLoaded || !shareable.value || !personal.value) {
    return <p role="status" className="text-muted-foreground">Loading your profile from this browser…</p>;
  }
  return (
    <ProfileEditor
      initialShareable={shareable.value}
      initialPrivate={personal.value}
      onSave={(nextShareable, nextPrivate) => {
        shareable.save(nextShareable);
        personal.save(nextPrivate);
      }}
    />
  );
}
