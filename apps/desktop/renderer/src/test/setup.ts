window.desktopApi = {
  projectNew: async () => ({
    doc: {
      version: "1.0.0",
      form: { title: "New Form", idString: "new_form", versionTag: "1", defaultLanguage: "en" },
      fields: [],
      choiceLists: [],
      meta: { createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    },
    filePath: null
  }),
  projectOpen: async () => null,
  projectSave: async (payload: any) => ({ doc: payload.doc, filePath: payload.filePath }),
  projectSaveAs: async (doc: any) => ({ doc, filePath: "C:/tmp/sample.xfd.json" }),
  projectValidate: async () => ({ errors: [], warnings: [] }),
  projectExportXlsx: async () => ({ ok: true, message: "ok" })
} as any;