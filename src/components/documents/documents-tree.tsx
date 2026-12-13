"use client";

import * as React from "react";
import { Tree, TreeItem, TreeItemLabel } from "@/components/reui/tree";
import { hotkeysCoreFeature, syncDataLoaderFeature } from "@headless-tree/core";
import { useTree } from "@headless-tree/react";
import {
  Download,
  Eye,
  FileText,
  FolderIcon,
  FolderOpenIcon,
  FolderPlus,
  History,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Share2,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatFileSize } from "@/lib/utils/format";
import type { DocumentItem, FolderItem } from "./documents-client";

interface TreeNode {
  name: string;
  kind: "folder" | "document";
  folder?: FolderItem;
  doc?: DocumentItem;
  children: string[];
}

const ROOT_ID = "root";

function buildNodes(folders: FolderItem[], documents: DocumentItem[]) {
  const nodes: Record<string, TreeNode> = {
    [ROOT_ID]: { name: "Documents", kind: "folder", children: [] },
  };

  for (const folder of folders) {
    nodes[`f:${folder.id}`] = {
      name: folder.name,
      kind: "folder",
      folder,
      children: [],
    };
  }

  for (const doc of documents) {
    nodes[`d:${doc.id}`] = {
      name: doc.title,
      kind: "document",
      doc,
      children: [],
    };
  }

  // Link folders to their parent, falling back to the root when the parent
  // is missing (a stale id must not orphan a whole branch).
  for (const folder of folders) {
    const parentId = folder.parentId ? `f:${folder.parentId}` : ROOT_ID;
    (nodes[parentId] ?? nodes[ROOT_ID]).children.push(`f:${folder.id}`);
  }

  for (const doc of documents) {
    const parentId = doc.folderId ? `f:${doc.folderId}` : ROOT_ID;
    (nodes[parentId] ?? nodes[ROOT_ID]).children.push(`d:${doc.id}`);
  }

  // Folders first, then documents, each alphabetical.
  for (const node of Object.values(nodes)) {
    node.children = node.children.filter((id) => nodes[id] !== undefined);
    node.children.sort((a, b) => {
      const aFolder = nodes[a]?.kind === "folder" ? 0 : 1;
      const bFolder = nodes[b]?.kind === "folder" ? 0 : 1;
      if (aFolder !== bFolder) return aFolder - bFolder;
      return (nodes[a]?.name ?? "").localeCompare(nodes[b]?.name ?? "", "fr");
    });
  }

  return nodes;
}

interface DocumentsTreeProps {
  folders: FolderItem[];
  documents: DocumentItem[];
  trash?: boolean;
  onOpen: (doc: DocumentItem) => void;
  onEdit: (doc: DocumentItem) => void;
  onVersions: (doc: DocumentItem) => void;
  onDelete: (doc: DocumentItem) => void;
  onRestore: (doc: DocumentItem) => void;
  onShare: (doc: DocumentItem) => void;
  onNewSubfolder: (folder: FolderItem) => void;
  onDeleteFolder: (folder: FolderItem) => void;
  selectedIds: ReadonlySet<string>;
  onToggleSelected: (documentId: string) => void;
}

export function DocumentsTree({
  folders,
  documents,
  trash = false,
  onOpen,
  onEdit,
  onVersions,
  onDelete,
  onRestore,
  onShare,
  onNewSubfolder,
  onDeleteFolder,
  selectedIds,
  onToggleSelected,
}: DocumentsTreeProps) {
  const nodes = React.useMemo(
    () => buildNodes(folders, documents),
    [folders, documents]
  );

  // Every folder starts open so the hierarchy is visible at a glance.
  const expandedItems = React.useMemo(
    () => folders.map((folder) => `f:${folder.id}`),
    [folders]
  );

  const tree = useTree<TreeNode>({
    initialState: { expandedItems },
    rootItemId: ROOT_ID,
    getItemName: (item) => item.getItemData()?.name ?? "",
    isItemFolder: (item) => (item.getItemData()?.children.length ?? 0) > 0,
    dataLoader: {
      // headless-tree throws if a cached child id survives a data change, so
      // never hand it undefined — the parent remounts this tree on changes,
      // and this fallback keeps any stale frame from crashing the page.
      getItem: (itemId) =>
        nodes[itemId] ?? { name: "", kind: "document", children: [] },
      getChildren: (itemId) => nodes[itemId]?.children ?? [],
    },
    features: [syncDataLoaderFeature, hotkeysCoreFeature],
  });

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-2">
      <Tree
        className="relative before:absolute before:inset-0 before:-ms-1 before:bg-[repeating-linear-gradient(to_right,transparent_0,transparent_calc(var(--tree-indent)-1px),var(--border)_calc(var(--tree-indent)-1px),var(--border)_calc(var(--tree-indent)))]"
        indent={20}
        tree={tree}
      >
        {tree.getItems().map((item) => {
          const data = item.getItemData();
          if (!data) return null;

          const isFolder = data.kind === "folder";
          const doc = data.doc;
          const folder = data.folder;

          return (
            <div
              key={item.getId()}
              className="group flex items-center gap-1"
            >
              {!isFolder && doc ? (
                <span className="flex shrink-0 items-center ps-1">
                  <Checkbox
                    checked={selectedIds.has(doc.id)}
                    onCheckedChange={() => onToggleSelected(doc.id)}
                    aria-label={`Sélectionner ${doc.title}`}
                  />
                </span>
              ) : (
                <span className="size-4 shrink-0 ps-1" aria-hidden />
              )}
              <TreeItem item={item} className="min-w-0 flex-1">
                <TreeItemLabel
                  className="before:bg-background relative w-full before:absolute before:inset-x-0 before:-inset-y-0.5 before:-z-10"
                  onClick={() => {
                    if (!isFolder && doc) onOpen(doc);
                  }}
                  title={
                    isFolder
                      ? data.name
                      : `${doc?.originalFilename ?? data.name} — ouvrir l'aperçu`
                  }
                >
                  <span className="flex w-full min-w-0 items-center gap-2">
                    {isFolder ? (
                      item.isExpanded() ? (
                        <FolderOpenIcon className="pointer-events-none size-4 shrink-0 text-[#0066FF]" />
                      ) : (
                        <FolderIcon className="pointer-events-none size-4 shrink-0 text-[#0066FF]" />
                      )
                    ) : (
                      <FileText className="pointer-events-none size-4 shrink-0 text-[#64748B]" />
                    )}
                    <span className="truncate">{data.name}</span>
                    {isFolder ? (
                      <span className="ms-auto ps-3 text-xs tabular-nums text-[#64748B]">
                        {data.children.length}
                      </span>
                    ) : doc ? (
                      <span className="ms-auto ps-3 text-xs tabular-nums text-[#64748B]">
                        {formatFileSize(doc.fileSize)}
                      </span>
                    ) : null}
                  </span>
                </TreeItemLabel>
              </TreeItem>

              <div className="shrink-0 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100">
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Actions pour ${data.name}`}
                      />
                    }
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-52 border-[#E2E8F0] bg-white"
                  >
                    {isFolder ? (
                      <>
                        <DropdownMenuItem
                          onClick={() => folder && onNewSubfolder(folder)}
                        >
                          <FolderPlus className="mr-2 h-4 w-4" />
                          Nouveau sous-dossier
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => folder && onDeleteFolder(folder)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Supprimer le dossier
                        </DropdownMenuItem>
                      </>
                    ) : doc ? (
                      <>
                        <DropdownMenuItem onClick={() => onOpen(doc)}>
                          <Eye className="mr-2 h-4 w-4" />
                          Aperçu
                        </DropdownMenuItem>
                        {!trash && (
                          <>
                            <DropdownMenuItem
                              render={
                                <a href={`/api/documents/${doc.id}/download`} />
                              }
                            >
                              <Download className="mr-2 h-4 w-4" />
                              Télécharger
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onEdit(doc)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onVersions(doc)}>
                              <History className="mr-2 h-4 w-4" />
                              Versions
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onShare(doc)}>
                              <Share2 className="mr-2 h-4 w-4" />
                              Partager
                            </DropdownMenuItem>
                          </>
                        )}
                        <DropdownMenuSeparator />
                        {trash ? (
                          <DropdownMenuItem onClick={() => onRestore(doc)}>
                            <RotateCcw className="mr-2 h-4 w-4" />
                            Restaurer
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => onDelete(doc)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Supprimer
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          );
        })}
      </Tree>
    </div>
  );
}
