"use client";

import { useState, type KeyboardEvent } from "react";
import { Label } from "@/components/ui/label";

interface TagInputProps {
  availableTags: Array<{ id: string; name: string }>;
  initialTags?: Array<{ name: string }>;
}

function normalizeForComparison(name: string): string {
  return name
    .trim()
    .replace(/^#+\s*/, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function TagInput({
  availableTags,
  initialTags = [],
}: TagInputProps) {
  const [selectedTags, setSelectedTags] = useState(
    () => initialTags.map((tag) => tag.name),
  );
  const [inputValue, setInputValue] = useState("");

  const addTag = (value: string) => {
    const trimmedValue = value
      .trim()
      .replace(/^#+\s*/, "")
      .replace(/\s+/g, " ");
    if (!trimmedValue) return;

    const existingTag = availableTags.find(
      (tag) =>
        normalizeForComparison(tag.name) ===
        normalizeForComparison(trimmedValue),
    );
    const tagName = existingTag?.name ?? trimmedValue;

    setSelectedTags((currentTags) =>
      currentTags.some(
        (tag) =>
          normalizeForComparison(tag) === normalizeForComparison(tagName),
      )
        ? currentTags
        : [...currentTags, tagName],
    );
    setInputValue("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(inputValue);
    }
  };

  return (
    <div className="space-y-2 md:col-span-2">
      <Label htmlFor="article-tags">Tag</Label>
      <div className="flex flex-wrap gap-2">
        {selectedTags.map((tag) => (
          <span
            key={normalizeForComparison(tag)}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-3 py-1 text-sm"
          >
            #{tag}
            <button
              type="button"
              onClick={() =>
                setSelectedTags((currentTags) =>
                  currentTags.filter(
                    (currentTag) =>
                      normalizeForComparison(currentTag) !==
                      normalizeForComparison(tag),
                  ),
                )
              }
              aria-label={`Hapus tag ${tag}`}
              className="font-semibold text-slate-500 hover:text-slate-900"
            >
              x
            </button>
            <input type="hidden" name="tags" value={tag} />
          </span>
        ))}
      </div>
      <input
        id="article-tags"
        list="article-tag-options"
        value={inputValue}
        onChange={(event) => setInputValue(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (inputValue.trim()) addTag(inputValue);
        }}
        placeholder="Ketik tag, lalu tekan Enter"
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <datalist id="article-tag-options">
        {availableTags.map((tag) => (
          <option key={tag.id} value={tag.name} />
        ))}
      </datalist>
      <p className="text-xs text-slate-500">
        Tag yang belum pernah dipakai akan dibuat saat artikel disimpan.
      </p>
    </div>
  );
}
