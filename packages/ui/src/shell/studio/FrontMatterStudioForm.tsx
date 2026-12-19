import {
  FRONT_MATTER_PROFILE_OPTIONS,
  type FrontMatterFormValue
} from "@tidaltolabs/markdown-document/front-matter";

export interface FrontMatterStudioFormProps {
  /** 当前结构化表单值 */
  value: FrontMatterFormValue;
  /** 字段局部更新回调 */
  onChangeField: (patch: Partial<FrontMatterFormValue>) => void;
}

/**
 * Front Matter 封面与文档元数据表单视图（含基础文档信息 + 4 类 Profile 专有字段及内置 5 画像封面预览）。
 */
export function FrontMatterStudioForm({
  value,
  onChangeField
}: FrontMatterStudioFormProps) {
  return (
    <div className="md-ui-studio-form">
      <div className="md-ui-studio-form__section">
        <h4>基础文档信息</h4>
        <div className="md-ui-studio-form__grid">
          <label className="md-ui-studio-field md-ui-studio-field--full">
            <span>文档标题</span>
            <input
              className="md-ui-input"
              value={value.title}
              placeholder="例如：年度架构评审与系统交付报告"
              onChange={(e) => onChangeField({ title: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field md-ui-studio-field--full">
            <span>副标题</span>
            <input
              className="md-ui-input"
              value={value.subtitle}
              placeholder="可选副标题或范围补充说明"
              onChange={(e) => onChangeField({ subtitle: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field md-ui-studio-field--full">
            <span>主题 / 摘要</span>
            <input
              className="md-ui-input"
              value={value.subject}
              placeholder="可选文档主题说明或 PDF 元数据摘要"
              onChange={(e) => onChangeField({ subject: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field">
            <span>作者 / 撰写人</span>
            <input
              className="md-ui-input"
              value={value.author}
              placeholder="姓名或团队"
              onChange={(e) => onChangeField({ author: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field">
            <span>部门 / 机构</span>
            <input
              className="md-ui-input"
              value={value.department}
              placeholder="所属部门"
              onChange={(e) => onChangeField({ department: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field">
            <span>日期</span>
            <input
              className="md-ui-input"
              value={value.date}
              placeholder="YYYY-MM-DD"
              onChange={(e) => onChangeField({ date: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field">
            <span>版本号</span>
            <input
              className="md-ui-input"
              value={value.version}
              placeholder="例如：v1.0"
              onChange={(e) => onChangeField({ version: e.target.value })}
            />
          </label>
          <label className="md-ui-studio-field md-ui-studio-field--full">
            <span>关键词（逗号分隔）</span>
            <input
              className="md-ui-input"
              value={value.keywords}
              placeholder="架构设计，工作台，规范"
              onChange={(e) => onChangeField({ keywords: e.target.value })}
            />
          </label>
        </div>
      </div>

      {value.profile === "official" ? (
        <div className="md-ui-studio-form__section">
          <h4>红头公文专有字段（official）</h4>
          <div className="md-ui-studio-form__grid">
            <label className="md-ui-studio-field">
              <span>发文机关</span>
              <input
                className="md-ui-input"
                value={value.officialIssuer}
                placeholder="例如：综合办公室"
                onChange={(e) => onChangeField({ officialIssuer: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>发文字号</span>
              <input
                className="md-ui-input"
                value={value.officialNumber}
                placeholder="例如：司办发〔2026〕12号"
                onChange={(e) => onChangeField({ officialNumber: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>密级</span>
              <input
                className="md-ui-input"
                value={value.officialSecrecy}
                placeholder="如：内部公开"
                onChange={(e) => onChangeField({ officialSecrecy: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>紧急程度</span>
              <input
                className="md-ui-input"
                value={value.officialUrgency}
                placeholder="如：平件 / 特急"
                onChange={(e) => onChangeField({ officialUrgency: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>签发人</span>
              <input
                className="md-ui-input"
                value={value.officialSignatory}
                onChange={(e) =>
                  onChangeField({ officialSignatory: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field">
              <span>印发机关</span>
              <input
                className="md-ui-input"
                value={value.officialPrintingOffice}
                onChange={(e) =>
                  onChangeField({ officialPrintingOffice: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field md-ui-studio-field--full">
              <span>抄送单位（逗号分隔）</span>
              <input
                className="md-ui-input"
                value={value.officialCopyTo}
                onChange={(e) => onChangeField({ officialCopyTo: e.target.value })}
              />
            </label>
          </div>
        </div>
      ) : null}

      {value.profile === "briefing" ? (
        <div className="md-ui-studio-form__section">
          <h4>工作简报专有字段（briefing）</h4>
          <div className="md-ui-studio-form__grid">
            <label className="md-ui-studio-field">
              <span>刊头名称</span>
              <input
                className="md-ui-input"
                value={value.briefingMasthead}
                placeholder="如：技术工作简报"
                onChange={(e) =>
                  onChangeField({ briefingMasthead: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field">
              <span>期号</span>
              <input
                className="md-ui-input"
                value={value.briefingIssue}
                placeholder="如：第 18 期"
                onChange={(e) => onChangeField({ briefingIssue: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>编印单位</span>
              <input
                className="md-ui-input"
                value={value.briefingPublisher}
                onChange={(e) =>
                  onChangeField({ briefingPublisher: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field">
              <span>签发人</span>
              <input
                className="md-ui-input"
                value={value.briefingSignatory}
                onChange={(e) =>
                  onChangeField({ briefingSignatory: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field md-ui-studio-field--full">
              <span>联系方式</span>
              <input
                className="md-ui-input"
                value={value.briefingContact}
                onChange={(e) => onChangeField({ briefingContact: e.target.value })}
              />
            </label>
          </div>
        </div>
      ) : null}

      {value.profile === "project-report" ? (
        <div className="md-ui-studio-form__section">
          <h4>项目报告专有字段（project-report）</h4>
          <div className="md-ui-studio-form__grid">
            <label className="md-ui-studio-field">
              <span>项目名称</span>
              <input
                className="md-ui-input"
                value={value.reportProjectName}
                onChange={(e) =>
                  onChangeField({ reportProjectName: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field">
              <span>文档类别</span>
              <input
                className="md-ui-input"
                value={value.reportDocumentType}
                placeholder="如：验收评审报告"
                onChange={(e) =>
                  onChangeField({ reportDocumentType: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field">
              <span>责任主体 / 业主</span>
              <input
                className="md-ui-input"
                value={value.reportOwner}
                onChange={(e) => onChangeField({ reportOwner: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>编制单位 / 人</span>
              <input
                className="md-ui-input"
                value={value.reportPreparedBy}
                onChange={(e) =>
                  onChangeField({ reportPreparedBy: e.target.value })
                }
              />
            </label>
          </div>
        </div>
      ) : null}

      {value.profile === "tender" ? (
        <div className="md-ui-studio-form__section">
          <h4>投标文件专有字段（tender）</h4>
          <div className="md-ui-studio-form__grid">
            <label className="md-ui-studio-field">
              <span>正副本标识</span>
              <input
                className="md-ui-input"
                value={value.tenderCopyMark}
                placeholder="如：正本"
                onChange={(e) => onChangeField({ tenderCopyMark: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>招标编号</span>
              <input
                className="md-ui-input"
                value={value.tenderProjectNumber}
                onChange={(e) =>
                  onChangeField({ tenderProjectNumber: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field md-ui-studio-field--full">
              <span>项目名称</span>
              <input
                className="md-ui-input"
                value={value.tenderProjectName}
                onChange={(e) =>
                  onChangeField({ tenderProjectName: e.target.value })
                }
              />
            </label>
            <label className="md-ui-studio-field">
              <span>分册 / 标段名称</span>
              <input
                className="md-ui-input"
                value={value.tenderVolume}
                placeholder="如：技术部分第一册"
                onChange={(e) => onChangeField({ tenderVolume: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field">
              <span>投标人</span>
              <input
                className="md-ui-input"
                value={value.tenderBidder}
                onChange={(e) => onChangeField({ tenderBidder: e.target.value })}
              />
            </label>
            <label className="md-ui-studio-field md-ui-studio-field--full">
              <span>法定代表人或委托代理人</span>
              <input
                className="md-ui-input"
                value={value.tenderRepresentative}
                onChange={(e) =>
                  onChangeField({ tenderRepresentative: e.target.value })
                }
              />
            </label>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * 供 `VisualBlockStudioDialog` 兜底展示的 5 画像内置封面元数据预览卡片。
 */
export function FrontMatterBuiltInPreview({
  frontMatter
}: {
  frontMatter: FrontMatterFormValue;
}) {
  const profileLabel =
    FRONT_MATTER_PROFILE_OPTIONS.find((p) => p.value === frontMatter.profile)
      ?.label ?? "标准文档";

  return (
    <div className="md-ui-studio-cover-preview">
      <span className="md-ui-studio-cover-preview__badge">{profileLabel}</span>
      <h4>{frontMatter.title || "未命名文档标题"}</h4>
      {frontMatter.subtitle ? <p>{frontMatter.subtitle}</p> : null}
      <dl className="md-ui-studio-cover-preview__meta">
        {frontMatter.author ? (
          <div>
            <dt>作者</dt>
            <dd>{frontMatter.author}</dd>
          </div>
        ) : null}
        {frontMatter.department ? (
          <div>
            <dt>部门</dt>
            <dd>{frontMatter.department}</dd>
          </div>
        ) : null}
        {frontMatter.version ? (
          <div>
            <dt>版本号</dt>
            <dd>{frontMatter.version}</dd>
          </div>
        ) : null}
        {frontMatter.date ? (
          <div>
            <dt>日期</dt>
            <dd>{frontMatter.date}</dd>
          </div>
        ) : null}
        {frontMatter.keywords ? (
          <div>
            <dt>关键词</dt>
            <dd>{frontMatter.keywords}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "official" && frontMatter.officialIssuer ? (
          <div>
            <dt>发文机关</dt>
            <dd>{frontMatter.officialIssuer}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "official" && frontMatter.officialNumber ? (
          <div>
            <dt>发文字号</dt>
            <dd>{frontMatter.officialNumber}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "briefing" && frontMatter.briefingMasthead ? (
          <div>
            <dt>刊头名称</dt>
            <dd>{frontMatter.briefingMasthead}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "briefing" && frontMatter.briefingIssue ? (
          <div>
            <dt>简报期号</dt>
            <dd>{frontMatter.briefingIssue}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "project-report" &&
        frontMatter.reportProjectName ? (
          <div>
            <dt>项目名称</dt>
            <dd>{frontMatter.reportProjectName}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "project-report" && frontMatter.reportOwner ? (
          <div>
            <dt>责任主体</dt>
            <dd>{frontMatter.reportOwner}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "tender" && frontMatter.tenderProjectNumber ? (
          <div>
            <dt>项目编号</dt>
            <dd>{frontMatter.tenderProjectNumber}</dd>
          </div>
        ) : null}
        {frontMatter.profile === "tender" && frontMatter.tenderBidder ? (
          <div>
            <dt>投标人</dt>
            <dd>{frontMatter.tenderBidder}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
