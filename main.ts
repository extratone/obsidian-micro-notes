import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting, requestUrl } from 'obsidian';

interface MicroblogSettings {
	appToken: string;
	notebookID: string;
}

const DEFAULT_SETTINGS: MicroblogSettings = {
	appToken: '',
	notebookID: ''
}

export default class MicroblogPlugin extends Plugin {
	settings: MicroblogSettings;

	async onload() {
		await this.loadSettings();

		// This adds a command to create a new Micro.blog note
		this.addCommand({
			id: 'create-microblog-note',
			name: 'Create Micro.blog Note',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				const content = editor.getValue();
				this.createMicroblogNote(content);
			}
		});

		// This adds a settings tab so the user can configure various aspects of the plugin
		this.addSettingTab(new MicroblogSettingTab(this.app, this));
	}

	onunload() {

	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	async createMicroblogNote(content: string) {
		const { appToken, notebookID } = this.settings;

		if (!appToken || !notebookID) {
			new Notice('Please configure the Micro.blog app token and notebook ID in the plugin settings.');
			return;
		}

		const headers = {
			'Authorization': `Bearer ${appToken}`,
			'Content-Type': 'application/x-www-form-urlencoded'
		};

		console.log('Micro.blog request headers:', headers);

		try {
			const response = await requestUrl({
				url: 'https://micro.blog/notes',
				method: 'POST',
				headers: headers,
				body: new URLSearchParams({
					notebook_id: notebookID,
					is_encrypted: 'false',
					is_sharing: 'true',
					text: content
				}).toString()
			});

			const data = response.json;
			if (data._microblog && data._microblog.shared_url) {
				const sharedUrl = data._microblog.shared_url;
				new Notice(`Note created and shared. URL: ${sharedUrl}`);
				navigator.clipboard.writeText(sharedUrl);

				const file = this.app.workspace.getActiveFile();
				if (file) {
					this.app.fileManager.processFrontMatter(file, (frontmatter) => {
						frontmatter['micro-share'] = sharedUrl;
					});
				}
			} else {
				new Notice('Error creating note. Please check the console for details.');
				console.error(data);
			}
		} catch (error) {
			new Notice('Error creating note. Please check the console for details.');
			console.error(error);
		}
	}
}

class MicroblogSettingTab extends PluginSettingTab {
	plugin: MicroblogPlugin;

	constructor(app: App, plugin: MicroblogPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('App Token')
			.setDesc('Your Micro.blog app token.')
			.addText(text => text
				.setPlaceholder('Enter your app token')
				.setValue(this.plugin.settings.appToken)
				.onChange(async (value) => {
					this.plugin.settings.appToken = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Notebook ID')
			.setDesc('The ID of the notebook to share to.')
			.addText(text => text
				.setPlaceholder('Enter your notebook ID')
				.setValue(this.plugin.settings.notebookID)
				.onChange(async (value) => {
					this.plugin.settings.notebookID = value;
					await this.plugin.saveSettings();
				}));
	}
}
