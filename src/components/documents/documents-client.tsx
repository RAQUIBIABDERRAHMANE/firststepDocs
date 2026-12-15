"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import {
  Upload,
  FolderPlus,
  LayoutGrid,
  List,
  ListTree,
  Search,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  Eye,
  Download,
  Pencil,
  Trash2,
  RotateCcw,
  History,
  Folder,
  Share2,
  Tag as TagIcon,
  Plus,
  Loader2,
  FileUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { DocumentsTree } from "@/components/documents/documents-tree";
import { PendingFilePreview } from "@/components/documents/pending-file-preview";
import { ShareDialog } from "@/components/shares/share-dialog";
import { island } from "@/lib/island";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatDate,
  formatFileSize,
  getDocumentExpirationStatus,
} from "@/lib/utils/format";

export interface DocumentCategoryItem {
  id: string;
  name: string;
  slug: string;
  color: string;
  isDefault: boolean;
}

export interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
}

export interface DocumentVersionItem {
  id: string;
  versionNumber: number;
  originalFilename: string;
  fileSize: number;
  createdAt: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  description: string | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  categoryId: string | null;
  folderId: string | null;
  category: DocumentCategoryItem | null;
  folder: FolderItem | null;
  issueDate: string | null;
  expirationDate: string | null;
  warningDays: number;
  currentVersion: number;
  createdAt: string;
  deletedAt: string | null;
  tags: Array<{ tag: { id: string; name: string } }>;
  versions: DocumentVersionItem[];
}

interface Props {
  initialDocuments: DocumentItem[];
  initialNextCursor: string | null;
  initialCategories: DocumentCategoryItem[];
  initialFolders: FolderItem[];
}

export function DocumentsClient({
  initialDocuments,
  initialNextCursor,
  initialCategories,
  initialFolders,
}: Props) {
  const router = useRouter();
  const [documents, setDocuments] = useState<DocumentItem[]>(initialDocuments);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [categories, setCategories] = useState<DocumentCategoryItem[]>(initialCategories);
  const [folders, setFolders] = useState<FolderItem[]>(initialFolders);

  const [viewMode, setViewMode] = useState<"tree" | "table" | "grid">("tree");
  const [showTrash, setShowTrash] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedFolder, setSelectedFolder] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Upload dialog
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewFileIndex, setPreviewFileIndex] = useState<number>(-1);
  const [dragOver, setDragOver] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("");
  const [uploadFolder, setUploadFolder] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadIssueDate, setUploadIssueDate] = useState("");
  const [uploadExpDate, setUploadExpDate] = useState("");
  const [uploadWarningDays, setUploadWarningDays] = useState("30");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Preview, Edit, Versions, Delete, New Category/Folder
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [editDoc, setEditDoc] = useState<DocumentItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editFolder, setEditFolder] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editIssueDate, setEditIssueDate] = useState("");
  const [editExpDate, setEditExpDate] = useState("");
  const [editTags, setEditTags] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [versionDoc, setVersionDoc] = useState<DocumentItem | null>(null);
  const [uploadingVersion, setUploadingVersion] = useState(false);
  const versionInputRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<{ doc: DocumentItem; permanent: boolean } | null>(null);
  const [folderDeleteTarget, setFolderDeleteTarget] = useState<FolderItem | null>(null);
  const [shareDoc, setShareDoc] = useState<DocumentItem | null>(null);

  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const [bulkMoveOpen, setBulkMoveOpen] = useState(false);
  const [bulkFolder, setBulkFolder] = useState("");
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkTags, setBulkTags] = useState("");
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderParent, setNewFolderParent] = useState("");

  async function refreshDocuments(trashMode = showTrash) {
    const res = await fetch(`/api/documents?trash=${trashMode}`);
    if (res.ok) {
      const data = await res.json();
      setDocuments(data.items ?? []);
      setNextCursor(data.nextCursor ?? null);
    }
  }

  async function loadMoreDocuments() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/documents?trash=${showTrash}&cursor=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) {
        toast.error("Impossible de charger la suite.");
        return;
      }
      const data = await res.json();
      setDocuments((prev) => [...prev, ...(data.items ?? [])]);
      setNextCursor(data.nextCursor ?? null);
    } catch {
      toast.error("Impossible de charger la suite.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function toggleTrashMode(nextTrash: boolean) {
    setShowTrash(nextTrash);
    await refreshDocuments(nextTrash);
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (uploadFiles.length === 0) {
      toast.error("Veuillez sélectionner au moins un fichier.");
      return;
    }

    setUploading(true);
    island.loading({
      title: "Importation en cours…",
      description: `${uploadFiles.length} fichier(s)`,
    });
    try {
      const fd = new FormData();
      uploadFiles.forEach((f) => fd.append("files", f));
      if (uploadTitle.trim()) fd.append("title", uploadTitle.trim());
      if (uploadCategory) fd.append("categoryId", uploadCategory);
      if (uploadFolder) fd.append("folderId", uploadFolder);
      if (uploadTags.trim()) fd.append("tags", uploadTags.trim());
      if (uploadDesc.trim()) fd.append("description", uploadDesc.trim());
      if (uploadIssueDate) fd.append("issueDate", uploadIssueDate);
      if (uploadExpDate) fd.append("expirationDate", uploadExpDate);
      fd.append("warningDays", uploadWarningDays || "30");

      const result = await new Promise<{
        ok: boolean;
        data: { error?: string };
        aborted?: boolean;
      }>((resolve) => {
        const xhr = new XMLHttpRequest();
        const cancel = { title: "Annuler", onClick: () => xhr.abort() };

        xhr.open("POST", "/api/documents");
        xhr.upload.onprogress = (event) => {
          if (!event.lengthComputable) return;
          const ratio = event.loaded / event.total;
          island.progress(ratio, {
            title: "Importation en cours…",
            description: `Envoi ${Math.round(ratio * 100)} % · ${uploadFiles.length} fichier(s)`,
            secondaryButton: cancel,
          });
        };
        xhr.onload = () => {
          let data: { error?: string } = {};
          try {
            data = JSON.parse(xhr.responseText);
          } catch {
            data = {};
          }
          resolve({ ok: xhr.status >= 200 && xhr.status < 300, data });
        };
        xhr.onerror = () =>
          resolve({ ok: false, data: { error: "Erreur réseau." } });
        xhr.onabort = () => resolve({ ok: false, data: {}, aborted: true });

        island.progress(0, {
          title: "Importation en cours…",
          description: `0 % · ${uploadFiles.length} fichier(s)`,
          secondaryButton: cancel,
        });
        xhr.send(fd);
      });

      if (result.aborted) {
        island.warning({ title: "Importation annulée" });
        return;
      }
      if (!result.ok) {
        island.error({
          title: result.data.error ?? "Échec de l'importation.",
        });
        return;
      }

      island.success({
        title: "Importation terminée",
        description: `${uploadFiles.length} document(s) ajouté(s) à l'archive.`,
      });
      setUploadOpen(false);
      setUploadFiles([]);
      setPreviewFile(null);
      setPreviewFileIndex(-1);
      setUploadTitle("");
      setUploadTags("");
      setUploadDesc("");
      setUploadIssueDate("");
      setUploadExpDate("");
      await refreshDocuments(false);
      setShowTrash(false);
      router.refresh();
    } catch {
      island.error({
        title: "Erreur lors de l'importation.",
      });
    } finally {
      setUploading(false);
    }
  }

  function openEdit(doc: DocumentItem) {
    setEditDoc(doc);
    setEditTitle(doc.title);
    setEditCategory(doc.categoryId ?? "");
    setEditFolder(doc.folderId ?? "");
    setEditDesc(doc.description ?? "");
    setEditIssueDate(doc.issueDate ? doc.issueDate.slice(0, 10) : "");
    setEditExpDate(doc.expirationDate ? doc.expirationDate.slice(0, 10) : "");
    setEditTags(doc.tags.map((t) => t.tag.name).join(", "));
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editDoc) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/documents/${editDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          categoryId: editCategory || null,
          folderId: editFolder || null,
          description: editDesc || null,
          issueDate: editIssueDate || null,
          expirationDate: editExpDate || null,
          tags: editTags.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      if (!res.ok) {
        toast.error("Impossible de mettre à jour le document.");
        return;
      }
      toast.success("Document mis à jour.");
      setEditDoc(null);
      await refreshDocuments();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteConfirmed() {
    if (!deleteTarget) return;
    const { doc, permanent } = deleteTarget;
    const res = await fetch(
      `/api/documents/${doc.id}${permanent ? "?permanent=true" : ""}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      if (permanent) {
        toast.success("Document supprimé définitivement.");
      } else {
        island.success({
          title: "Document déplacé vers la corbeille",
          description: doc.title,
          secondaryButton: {
            title: "Annuler",
            onClick: () => {
              void undoTrash(doc);
            },
          },
        });
      }
      setDeleteTarget(null);
      await refreshDocuments();
    } else {
      toast.error("Erreur lors de la suppression.");
    }
  }

  async function undoTrash(doc: DocumentItem) {
    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restore: true }),
    });
    if (res.ok) {
      island.success({ title: "Document restauré", description: doc.title });
      await refreshDocuments();
    } else {
      island.error({ title: "Restauration impossible." });
    }
  }

  async function handleRestore(doc: DocumentItem) {
    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restore: true }),
    });
    if (res.ok) {
      toast.success("Document restauré.");
      await refreshDocuments(true);
    }
  }

  async function handleNewVersionUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !versionDoc) return;
    setUploadingVersion(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/documents/${versionDoc.id}/versions`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Impossible d'importer la nouvelle version.");
        return;
      }
      toast.success(`Version v${data.document.currentVersion} enregistrée.`);
      await refreshDocuments();
      setVersionDoc((prev) =>
        prev ? { ...prev, versions: data.document.versions, currentVersion: data.document.currentVersion } : null
      );
    } finally {
      setUploadingVersion(false);
      if (versionInputRef.current) versionInputRef.current.value = "";
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch("/api/documents/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCatName.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setCategories((prev) => [...prev, data.category]);
      setNewCatName("");
      setNewCatOpen(false);
      toast.success("Catégorie créée.");
    }
  }

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const res = await fetch("/api/documents/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newFolderName.trim(),
        parentId: newFolderParent || null,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFolders((prev) => [...prev, data.folder]);
      setNewFolderName("");
      setNewFolderParent("");
      setNewFolderOpen(false);
      toast.success("Dossier créé.");
    }
  }

  async function handleDeleteFolder(folder: FolderItem) {
    const res = await fetch(`/api/documents/folders?id=${folder.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Impossible de supprimer le dossier.");
      return;
    }

    // The API sets children's parentId and documents' folderId to null, so
    // mirror that locally instead of refetching the whole page.
    const removedId = folder.id;
    setFolders((prev) =>
      prev
        .filter((f) => f.id !== removedId)
        .map((f) =>
          f.parentId === removedId ? { ...f, parentId: null } : f
        )
    );
    setDocuments((prev) =>
      prev.map((d) =>
        d.folderId === removedId ? { ...d, folderId: null, folder: null } : d
      )
    );
    if (selectedFolder === removedId) setSelectedFolder("ALL");
    if (newFolderParent === removedId) setNewFolderParent("");
    setFolderDeleteTarget(null);
    toast.success("Dossier supprimé. Son contenu a été déplacé à la racine.");
  }

  const filteredDocs = documents.filter((doc) => {
    if (selectedCategory !== "ALL" && doc.categoryId !== selectedCategory) return false;
    if (selectedFolder !== "ALL" && doc.folderId !== selectedFolder) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = doc.title.toLowerCase().includes(q);
      const matchFile = doc.originalFilename.toLowerCase().includes(q);
      const matchTag = doc.tags.some((t) => t.tag.name.toLowerCase().includes(q));
      if (!matchTitle && !matchFile && !matchTag) return false;
    }
    return true;
  });

  // Headless-tree caches child ids; remount it whenever the hierarchy or its
  // membership changes (folder deleted, document moved, trash toggled) so a
  // deleted id can never linger in the cache.
  const treeKey = `${folders
    .map((folder) => `${folder.id}:${folder.parentId ?? ""}`)
    .join(",")}|${filteredDocs
    .map((doc) => `${doc.id}:${doc.folderId ?? ""}`)
    .join(",")}`;

  const visibleSelected = filteredDocs.filter((doc) =>
    selectedDocIds.has(doc.id)
  );
  const allVisibleSelected =
    filteredDocs.length > 0 && visibleSelected.length === filteredDocs.length;

  function toggleSelected(id: string) {
    setSelectedDocIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    setSelectedDocIds(new Set(filteredDocs.map((doc) => doc.id)));
  }

  async function runBulk(payload: {
    action: "move" | "tag" | "delete";
    folderId?: string | null;
    tags?: string[];
  }) {
    const ids = visibleSelected.map((doc) => doc.id);
    if (ids.length === 0) return;

    setBulkBusy(true);
    try {
      const res = await fetch("/api/documents/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, ids }),
      });
      const data = await res.json();
      if (!res.ok) {
        island.error({ title: data.error ?? "Action impossible." });
        return;
      }

      const label =
        payload.action === "move"
          ? "Documents déplacés"
          : payload.action === "tag"
            ? "Documents étiquetés"
            : "Documents mis à la corbeille";
      island.success({
        title: label,
        description: `${ids.length} document(s)`,
      });
      setSelectedDocIds(new Set());
      setBulkMoveOpen(false);
      setBulkTagOpen(false);
      setBulkDeleteOpen(false);
      await refreshDocuments();
    } finally {
      setBulkBusy(false);
    }
  }

  function renderFileIcon(mime: string) {
    if (mime.startsWith("image/")) return <ImageIcon className="h-4 w-4 text-[#06B6D4]" />;
    if (mime.includes("spreadsheet") || mime.includes("excel") || mime === "text/csv")
      return <FileSpreadsheet className="h-4 w-4 text-[#10B981]" />;
    return <FileText className="h-4 w-4 text-[#0066FF]" />;
  }

  function renderExpirationBadge(doc: DocumentItem) {
    const exp = getDocumentExpirationStatus(doc.expirationDate, doc.warningDays);
    switch (exp.status) {
      case "EXPIRED":
        return (
          <Badge className="bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/20 hover:bg-[#EF4444]/10">
            Expiré
          </Badge>
        );
      case "EXPIRING_SOON":
        return (
          <Badge className="bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/20 hover:bg-[#F59E0B]/10">
            Expire dans {exp.daysRemaining}j
          </Badge>
        );
      case "VALID":
        return (
          <Badge className="bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20 hover:bg-[#10B981]/10">
            Valide
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="border-[#E2E8F0] text-[#64748B]">
            Sans expiration
          </Badge>
        );
    }
  }

  return (
    <PageEnter className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Archive documentaire
          </h1>
          <p className="text-sm text-[#64748B]">
            Stockage privé sécurisé, catégorisation, versions et suivi des expirations
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setNewFolderOpen(true)}
            className="border-[#E2E8F0] bg-white"
          >
            <FolderPlus className="mr-1.5 h-4 w-4" />
            Nouveau dossier
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setNewCatOpen(true)}
            className="border-[#E2E8F0] bg-white"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Catégorie
          </Button>
          <Button
            size="sm"
            onClick={() => setUploadOpen(true)}
            className="bg-[#0066FF] hover:bg-[#0052CC] text-white"
          >
            <Upload className="mr-1.5 h-4 w-4" />
            Importer des documents
          </Button>
        </div>
      </div>

      {/* Filters & Toolbar */}
      <Card className="border-[#E2E8F0] bg-white shadow-none">
        <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
              <Input
                placeholder="Rechercher par titre, fichier, tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-9"
              />
            </div>

            <Select value={selectedCategory} onValueChange={(v) => setSelectedCategory(v ?? "ALL")}>
              <SelectTrigger className="w-full sm:w-48 h-9 bg-white">
                <SelectValue placeholder="Catégorie" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Toutes les catégories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedFolder} onValueChange={(v) => setSelectedFolder(v ?? "ALL")}>
              <SelectTrigger className="w-full sm:w-44 h-9 bg-white">
                <SelectValue placeholder="Dossier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tous les dossiers</SelectItem>
                {folders.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={showTrash ? "destructive" : "outline"}
              size="sm"
              onClick={() => toggleTrashMode(!showTrash)}
              className={!showTrash ? "border-[#E2E8F0] bg-white" : ""}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              {showTrash ? "Quitter la corbeille" : "Corbeille"}
            </Button>

            <div className="flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
              <Button
                variant={viewMode === "tree" ? "secondary" : "ghost"}
                size="icon"
                className="h-7 w-7"
                onClick={() => setViewMode("tree")}
                aria-label="Vue arborescente"
              >
                <ListTree className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="icon"
                className="h-7 w-7"
                onClick={() => setViewMode("table")}
                aria-label="Vue tableau"
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "grid" ? "secondary" : "ghost"}
                size="icon"
                className="h-7 w-7"
                onClick={() => setViewMode("grid")}
                aria-label="Vue grille"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Document Listing */}
      {filteredDocs.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FileText className="h-10 w-10 text-[#64748B]/40 mb-3" />
            <p className="text-sm font-medium text-[#0F172A]">
              {showTrash
                ? "La corbeille est vide."
                : "Aucun document pour le moment."}
            </p>
            {!showTrash && (
              <>
                <p className="text-xs text-[#64748B] mt-1 max-w-md">
                  Importez votre premier document d&apos;entreprise pour démarrer votre archive numérique sécurisée.
                </p>
                <Button
                  size="sm"
                  onClick={() => setUploadOpen(true)}
                  className="mt-4 bg-[#0066FF] hover:bg-[#0052CC] text-white"
                >
                  <Upload className="mr-1.5 h-4 w-4" />
                  Importer un document
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : viewMode === "tree" ? (
        <div className="space-y-3">
          {!showTrash && visibleSelected.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
              <span className="text-sm font-medium text-[#0F172A]">
                {visibleSelected.length} sélectionné(s)
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={selectAllVisible}
                disabled={allVisibleSelected}
                className="border-[#E2E8F0] bg-white"
              >
                Tout sélectionner
              </Button>
              <div className="ms-auto flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#E2E8F0] bg-white"
                  onClick={() => {
                    setBulkFolder("");
                    setBulkMoveOpen(true);
                  }}
                >
                  Déplacer
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-[#E2E8F0] bg-white"
                  onClick={() => {
                    setBulkTags("");
                    setBulkTagOpen(true);
                  }}
                >
                  Étiqueter
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setBulkDeleteOpen(true)}
                >
                  Supprimer
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedDocIds(new Set())}
                >
                  Désélectionner
                </Button>
              </div>
            </div>
          ) : null}

          <DocumentsTree
            key={treeKey}
            folders={folders}
            documents={filteredDocs}
            trash={showTrash}
            selectedIds={selectedDocIds}
            onToggleSelected={toggleSelected}
            onOpen={setPreviewDoc}
            onEdit={openEdit}
            onVersions={setVersionDoc}
            onDelete={(doc) => setDeleteTarget({ doc, permanent: showTrash })}
            onRestore={handleRestore}
            onShare={setShareDoc}
            onNewSubfolder={(folder) => {
              setNewFolderParent(folder.id);
              setNewFolderOpen(true);
            }}
            onDeleteFolder={setFolderDeleteTarget}
          />
        </div>
      ) : viewMode === "table" ? (
        <Card className="border-[#E2E8F0] bg-white shadow-none overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#F8FAFC]">
                <TableHead>Document</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Taille</TableHead>
                <TableHead>Expiration</TableHead>
                <TableHead>Version</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDocs.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5">{renderFileIcon(doc.mimeType)}</div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate">
                          {doc.title}
                        </p>
                        <p className="text-xs text-[#64748B] truncate">
                          {doc.originalFilename}
                          {doc.folder ? ` • 📁 ${doc.folder.name}` : ""}
                        </p>
                        {doc.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {doc.tags.map((t) => (
                              <Badge
                                key={t.tag.id}
                                variant="secondary"
                                className="text-[10px] px-1.5 py-0"
                              >
                                <TagIcon className="mr-0.5 h-2.5 w-2.5" />
                                {t.tag.name}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {doc.category?.name ?? "Non classé"}
                  </TableCell>
                  <TableCell className="text-xs text-[#64748B]">
                    {formatFileSize(doc.fileSize)}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {renderExpirationBadge(doc)}
                      {doc.expirationDate && (
                        <p className="text-[11px] text-[#64748B]">
                          {formatDate(doc.expirationDate)}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">
                      v{doc.currentVersion}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {!showTrash ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setPreviewDoc(doc)}
                            title="Aperçu"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <a href={`/api/documents/${doc.id}/download`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Télécharger"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </a>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEdit(doc)}
                            title="Modifier"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setVersionDoc(doc)}
                            title="Versions"
                          >
                            <History className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setShareDoc(doc)}
                            title="Partager"
                          >
                            <Share2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-[#EF4444]"
                            onClick={() => setDeleteTarget({ doc, permanent: false })}
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRestore(doc)}
                          >
                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                            Restaurer
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-[#EF4444]"
                            onClick={() => setDeleteTarget({ doc, permanent: true })}
                          >
                            Supprimer
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDocs.map((doc) => (
            <Card key={doc.id} className="border-[#E2E8F0] bg-white shadow-none">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderFileIcon(doc.mimeType)}
                    <p className="font-medium text-sm text-[#0F172A] truncate">
                      {doc.title}
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    v{doc.currentVersion}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748B] truncate">
                  {doc.originalFilename} • {formatFileSize(doc.fileSize)}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#64748B]">
                    {doc.category?.name ?? "Non classé"}
                  </span>
                  {renderExpirationBadge(doc)}
                </div>
                <div className="flex items-center justify-end gap-1 pt-2 border-t border-[#E2E8F0]">
                  <Button variant="ghost" size="sm" onClick={() => setPreviewDoc(doc)}>
                    <Eye className="mr-1 h-3.5 w-3.5" /> Aperçu
                  </Button>
                  <a href={`/api/documents/${doc.id}/download`}>
                    <Button variant="ghost" size="sm">
                      <Download className="mr-1 h-3.5 w-3.5" /> Télécharger
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {nextCursor && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadMoreDocuments}
            disabled={loadingMore}
          >
            {loadingMore ? "Chargement…" : "Charger plus de documents"}
          </Button>
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>Importer des documents</DialogTitle>
            <DialogDescription>
              Formats supportés : PDF, JPG, PNG, WEBP, DOC/DOCX, XLS/XLSX, CSV, TXT (max 25 Mo).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = Array.from(e.dataTransfer.files);
                setUploadFiles((prev) => [...prev, ...dropped]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-6 text-center transition-colors ${
                dragOver
                  ? "border-[#0066FF] bg-[#0066FF]/5"
                  : "border-[#E2E8F0] hover:border-[#0066FF]/50"
              }`}
            >
              <FileUp className="mx-auto h-8 w-8 text-[#64748B]" />
              <p className="mt-2 text-sm font-medium text-[#0F172A]">
                Glissez-déposez vos fichiers ici ou cliquez pour parcourir
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  const chosen = Array.from(e.target.files ?? []);
                  setUploadFiles((prev) => [...prev, ...chosen]);
                }}
              />
            </div>

            {uploadFiles.length > 0 && (
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {uploadFiles.map((f, i) => (
                  <div
                    key={`${f.name}-${i}`}
                    className="flex items-center justify-between gap-2 text-xs bg-[#F8FAFC] px-2.5 py-1.5 rounded border border-[#E2E8F0]"
                  >
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    {f.type === "application/pdf" ||
                    f.type.startsWith("image/") ||
                    f.name.toLowerCase().endsWith(".pdf") ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewFileIndex(i);
                          setPreviewFile(f);
                        }}
                        className="shrink-0 font-medium text-[#0066FF] hover:underline"
                      >
                        Aperçu
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setUploadFiles((prev) => prev.filter((_, idx) => idx !== i));
                        if (previewFileIndex === i) {
                          setPreviewFile(null);
                          setPreviewFileIndex(-1);
                        }
                      }}
                      className="shrink-0 text-[#EF4444]"
                    >
                      Retirer
                    </button>
                  </div>
                ))}
              </div>
            )}

            {uploadFiles.length <= 1 && (
              <div className="space-y-1.5">
                <Label>Titre du document (optionnel)</Label>
                <Input
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Ex: Statuts constitutifs SARL"
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Select value={uploadCategory} onValueChange={(v) => setUploadCategory(v ?? "")}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Sélectionner..." />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Dossier</Label>
                <Select value={uploadFolder} onValueChange={(v) => setUploadFolder(v ?? "")}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Racine" />
                  </SelectTrigger>
                  <SelectContent>
                    {folders.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date d&apos;émission</Label>
                <Input
                  type="date"
                  value={uploadIssueDate}
                  onChange={(e) => setUploadIssueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Date d&apos;expiration</Label>
                <Input
                  type="date"
                  value={uploadExpDate}
                  onChange={(e) => setUploadExpDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tags (séparés par des virgules)</Label>
                <Input
                  value={uploadTags}
                  onChange={(e) => setUploadTags(e.target.value)}
                  placeholder="Ex: fiscal, 2026, important"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Alerte expiration (jours avant)</Label>
                <Input
                  type="number"
                  min={0}
                  max={365}
                  value={uploadWarningDays}
                  onChange={(e) => setUploadWarningDays(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={uploadDesc}
                onChange={(e) => setUploadDesc(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
                Annuler
              </Button>
              <Button
                type="submit"
                disabled={uploading}
                className="bg-[#0066FF] hover:bg-[#0052CC] text-white"
              >
                {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Importer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Integrated Document Preview */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent className="sm:max-w-4xl bg-white">
          <DialogHeader>
            <DialogTitle>{previewDoc?.title}</DialogTitle>
            <DialogDescription>
              {previewDoc?.originalFilename} •{" "}
              {previewDoc ? formatFileSize(previewDoc.fileSize) : ""}
            </DialogDescription>
          </DialogHeader>
          {previewDoc && (
            <div className="h-[65vh] w-full overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center">
              {previewDoc.mimeType === "application/pdf" ? (
                <iframe
                  src={`/api/documents/${previewDoc.id}/download?inline=1`}
                  className="h-full w-full"
                  title={previewDoc.title}
                />
              ) : previewDoc.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/documents/${previewDoc.id}/download?inline=1`}
                  alt={previewDoc.title}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="text-center space-y-3 p-6">
                  <FileText className="mx-auto h-12 w-12 text-[#64748B]" />
                  <p className="text-sm text-[#0F172A]">
                    Aperçu direct non disponible pour ce format ({previewDoc.mimeType}).
                  </p>
                  <a href={`/api/documents/${previewDoc.id}/download`}>
                    <Button className="bg-[#0066FF] hover:bg-[#0052CC] text-white">
                      <Download className="mr-2 h-4 w-4" />
                      Télécharger le fichier
                    </Button>
                  </a>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Metadata Dialog */}
      <Dialog open={Boolean(editDoc)} onOpenChange={(o) => !o && setEditDoc(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Modifier les métadonnées</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-1">
              <Label>Titre</Label>
              <Input
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Catégorie</Label>
                <Select value={editCategory} onValueChange={(v) => setEditCategory(v ?? "")}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Aucune" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Dossier</Label>
                <Select value={editFolder} onValueChange={(v) => setEditFolder(v ?? "")}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Racine" />
                  </SelectTrigger>
                  <SelectContent>
                    {folders.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Date d&apos;émission</Label>
                <Input
                  type="date"
                  value={editIssueDate}
                  onChange={(e) => setEditIssueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Date d&apos;expiration</Label>
                <Input
                  type="date"
                  value={editExpDate}
                  onChange={(e) => setEditExpDate(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Tags</Label>
              <Input value={editTags} onChange={(e) => setEditTags(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea rows={2} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditDoc(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={savingEdit} className="bg-[#0066FF] text-white">
                {savingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Version History Dialog */}
      <Dialog open={Boolean(versionDoc)} onOpenChange={(o) => !o && setVersionDoc(null)}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>Historique des versions — {versionDoc?.title}</DialogTitle>
            <DialogDescription>
              Importez une nouvelle version sans perdre l&apos;historique précédent.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <input
                ref={versionInputRef}
                type="file"
                className="hidden"
                onChange={handleNewVersionUpload}
              />
              <Button
                size="sm"
                disabled={uploadingVersion}
                onClick={() => versionInputRef.current?.click()}
                className="bg-[#0066FF] text-white"
              >
                {uploadingVersion && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Upload className="mr-1.5 h-4 w-4" />
                Importer une nouvelle version
              </Button>
            </div>
            <div className="divide-y divide-[#E2E8F0] border rounded-md">
              {versionDoc?.versions.map((v) => (
                <div key={v.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <div>
                    <p className="font-medium text-[#0F172A]">
                      Version v{v.versionNumber} — {v.originalFilename}
                    </p>
                    <p className="text-[#64748B]">
                      {formatFileSize(v.fileSize)} • {formatDate(v.createdAt, "dd/MM/yyyy HH:mm")}
                    </p>
                  </div>
                  <a href={`/api/documents/${versionDoc.id}/download?version=${v.versionNumber}`}>
                    <Button variant="ghost" size="sm">
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Category Dialog */}
      <Dialog open={newCatOpen} onOpenChange={setNewCatOpen}>
        <DialogContent className="sm:max-w-sm bg-white">
          <DialogHeader>
            <DialogTitle>Nouvelle catégorie</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-3">
            <Input
              required
              placeholder="Nom de la catégorie"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <DialogFooter>
              <Button type="submit" className="bg-[#0066FF] text-white">
                Créer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent className="sm:max-w-sm bg-white">
          <DialogHeader>
            <DialogTitle>Nouveau dossier</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateFolder} className="space-y-3">
            <Input
              required
              placeholder="Nom du dossier"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
            />
            <Select
              value={newFolderParent || "ROOT"}
              onValueChange={(v) => setNewFolderParent(v === "ROOT" ? "" : (v ?? ""))}
            >
              <SelectTrigger className="w-full bg-white">
                <SelectValue placeholder="Dossier parent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ROOT">Racine (aucun parent)</SelectItem>
                {folders.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button type="submit" className="bg-[#0066FF] text-white">
                <Folder className="mr-1.5 h-4 w-4" /> Créer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
      >
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget?.permanent
                ? "Supprimer définitivement ce document ?"
                : "Déplacer vers la corbeille ?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.permanent
                ? "Cette action est irréversible et supprimera toutes les versions du fichier."
                : "Le document pourra être restauré ultérieurement depuis la corbeille."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirmed}
              className="bg-[#EF4444] hover:bg-[#DC2626] text-white"
            >
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={bulkMoveOpen} onOpenChange={setBulkMoveOpen}>
        <DialogContent className="bg-white sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Déplacer {visibleSelected.length} document(s)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select
              value={bulkFolder || "ROOT"}
              onValueChange={(value) =>
                setBulkFolder(value === "ROOT" ? "" : (value ?? ""))
              }
            >
              <SelectTrigger className="w-full bg-white">
                <SelectValue placeholder="Dossier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ROOT">Racine (aucun dossier)</SelectItem>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button
                onClick={() =>
                  runBulk({ action: "move", folderId: bulkFolder || null })
                }
                disabled={bulkBusy}
                className="bg-[#0066FF] text-white"
              >
                Déplacer
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkTagOpen} onOpenChange={setBulkTagOpen}>
        <DialogContent className="bg-white sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Étiqueter {visibleSelected.length} document(s)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={bulkTags}
              onChange={(event) => setBulkTags(event.target.value)}
              placeholder="TVA, contrat, 2026"
            />
            <p className="text-xs text-[#64748B]">
              Séparez les étiquettes par des virgules.
            </p>
            <DialogFooter>
              <Button
                onClick={() =>
                  runBulk({
                    action: "tag",
                    tags: bulkTags
                      .split(",")
                      .map((tag) => tag.trim())
                      .filter(Boolean),
                  })
                }
                disabled={
                  bulkBusy ||
                  bulkTags
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter(Boolean).length === 0
                }
                className="bg-[#0066FF] text-white"
              >
                Étiqueter
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Déplacer {visibleSelected.length} document(s) vers la corbeille ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Ils pourront être restaurés depuis la corbeille.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => runBulk({ action: "delete" })}
              disabled={bulkBusy}
              className="bg-[#EF4444] text-white hover:bg-[#DC2626]"
            >
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <PendingFilePreview
        file={previewFile}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewFile(null);
            setPreviewFileIndex(-1);
          }
        }}
        onRemove={
          previewFileIndex >= 0
            ? () => {
                setUploadFiles((prev) =>
                  prev.filter((_, idx) => idx !== previewFileIndex)
                );
                setPreviewFileIndex(-1);
              }
            : undefined
        }
      />

      {shareDoc ? (
        <ShareDialog
          open={Boolean(shareDoc)}
          onOpenChange={(open) => !open && setShareDoc(null)}
          scope="DOCUMENT"
          entityId={shareDoc.id}
          entityLabel={shareDoc.title}
        />
      ) : null}

      {/* Folder Delete Confirmation */}
      <AlertDialog
        open={Boolean(folderDeleteTarget)}
        onOpenChange={(o) => !o && setFolderDeleteTarget(null)}
      >
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Supprimer le dossier « {folderDeleteTarget?.name} » ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Les sous-dossiers et les documents qu&apos;il contient ne seront
              pas supprimés : ils seront déplacés à la racine.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                folderDeleteTarget && handleDeleteFolder(folderDeleteTarget)
              }
              className="bg-[#EF4444] hover:bg-[#DC2626] text-white"
            >
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageEnter>
  );
}
