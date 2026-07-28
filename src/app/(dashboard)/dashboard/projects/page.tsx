"use client";

import { useState } from "react";
import { useProjects, useCreateProject } from "@/hooks/use-projects";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import * as Dialog from "@radix-ui/react-dialog";

const STATUS_COLORS = {
  draft: "outline",
  in_progress: "default",
  review: "warning",
  approved: "success",
  archived: "outline",
} as const;

export default function ProjectsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { data, isLoading } = useProjects({ page, limit: 20, search: search || undefined });
  const createProject = useCreateProject();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Projects</h1>
        <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
          <Dialog.Trigger asChild>
            <Button>New Project</Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/50" />
            <Dialog.Content className="fixed left-1/2 top-1/2 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-lg">
              <Dialog.Title className="text-lg font-semibold">
                Create Project
              </Dialog.Title>
              <form
                className="mt-4 space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  await createProject.mutateAsync({
                    title: fd.get("title") as string,
                    sourceLanguage: fd.get("sourceLanguage") as string,
                    targetLanguage: fd.get("targetLanguage") as string,
                    clientName: (fd.get("clientName") as string) || undefined,
                    description: (fd.get("description") as string) || undefined,
                  });
                  setIsOpen(false);
                }}
              >
                <div>
                  <label className="block text-sm font-medium">Title</label>
                  <input name="title" required className="mt-1 block w-full rounded-md border px-3 py-2 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium">Source Language</label>
                    <input name="sourceLanguage" required defaultValue="en" className="mt-1 block w-full rounded-md border px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium">Target Language</label>
                    <input name="targetLanguage" required defaultValue="ru" className="mt-1 block w-full rounded-md border px-3 py-2 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium">Client</label>
                  <input name="clientName" className="mt-1 block w-full rounded-md border px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium">Description</label>
                  <textarea name="description" rows={3} className="mt-1 block w-full rounded-md border px-3 py-2 text-sm" />
                </div>
                <div className="flex justify-end gap-2">
                  <Dialog.Close asChild>
                    <Button type="button" variant="outline">Cancel</Button>
                  </Dialog.Close>
                  <Button type="submit" disabled={createProject.isPending}>
                    {createProject.isPending ? "Creating..." : "Create"}
                  </Button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      <div>
        <input
          type="search"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-full max-w-sm rounded-md border px-3 py-2 text-sm"
        />
      </div>

      {isLoading ? (
        <p className="text-gray-500">Loading projects...</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.items as Array<{ id: string; title: string; status: string; sourceLanguage: string; targetLanguage: string; clientName?: string }>)?.map((project) => (
            <Card key={project.id}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-base">{project.title}</CardTitle>
                  <Badge variant={STATUS_COLORS[project.status as keyof typeof STATUS_COLORS] ?? "outline"}>
                    {project.status.replace("_", " ")}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-1 text-sm text-gray-600">
                  <p>{project.sourceLanguage} → {project.targetLanguage}</p>
                  {project.clientName && <p>Client: {project.clientName}</p>}
                </div>
                <Button variant="link" className="mt-2 h-auto p-0 text-sm" asChild>
                  <a href={`/dashboard/projects/${project.id}`}>
                    Open →
                  </a>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {data?.pagination && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-gray-600">
            Page {data.pagination.page} of {Math.ceil(data.pagination.total / data.pagination.limit)}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page * data.pagination.limit >= data.pagination.total}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
