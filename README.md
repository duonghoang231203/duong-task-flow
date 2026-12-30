# Quy trình làm task của Dương

`$duong-task-flow` giúp Codex chọn các bước phù hợp với yêu cầu, từ phân tích ticket, đối chiếu Figma và API đến sửa lỗi, kiểm thử và bàn giao. Nếu chỉ yêu cầu phân tích, Codex dừng trước khi sửa code.

## Cài trên máy khác

Các lệnh dưới đây dùng Bash hoặc Zsh trên macOS, Linux hoặc WSL. Chạy trong cùng môi trường với Codex. Máy cần có Git, OpenSSH, Codex và quyền đọc repo private này.

### 1. Cấu hình hai tài khoản GitHub qua SSH

| Phạm vi | SSH alias | Tài khoản GitHub | Repo mẫu |
| --- | --- | --- | --- |
| NoteX, NoteX EE và nhánh promote | `github.com-sotatek` | `Sotatek-DuongNguyen9` | `sota-labs/notex-interface` |
| Skill cá nhân | `github.com-duonghoang` | `duonghoang231203` | `duonghoang231203/duong-task-flow` |

Nếu máy chỉ dùng cho skill cá nhân, làm các bước dành cho `duonghoang`. Các tên file dưới đây là gợi ý cho máy mới. Nếu đã có khóa riêng cho từng tài khoản, giữ nguyên file và dùng đường dẫn tương ứng trong `IdentityFile`.

#### Tạo khóa và đăng ký với GitHub

Chỉ tạo khóa còn thiếu. Đặt mật khẩu bảo vệ khi được hỏi. Nếu SSH hỏi ghi đè khóa hiện có, chọn **n**.

```bash
mkdir -p "$HOME/.ssh"
chmod 700 "$HOME/.ssh"
ssh-keygen -t ed25519 -C "Sotatek-DuongNguyen9" -f "$HOME/.ssh/id_ed25519_sotatek"
ssh-keygen -t ed25519 -C "duonghoang231203" -f "$HOME/.ssh/id_ed25519_duonghoang"
```

Đăng nhập lần lượt từng tài khoản, kiểm tra username rồi vào [GitHub → Settings → SSH and GPG keys](https://github.com/settings/keys). Chọn **New SSH key → Authentication Key**, đặt tên theo máy và dán đúng một dòng khóa công khai tương ứng.

```bash
# Tài khoản Sotatek-DuongNguyen9
cat "$HOME/.ssh/id_ed25519_sotatek.pub"

# Tài khoản duonghoang231203
cat "$HOME/.ssh/id_ed25519_duonghoang.pub"
```

Chỉ sao chép file có đuôi `.pub`. Giữ khóa riêng trên máy, ngoài repo. Nếu tổ chức yêu cầu SSO, cấp quyền cho khóa công ty qua **Configure SSO**.

#### Khai báo alias trong OpenSSH

Mở `~/.ssh/config`. Thêm hoặc cập nhật hai khối sau trước quy tắc chung `Host *`. Giữ các host khác và tránh khai báo trùng alias.

```sshconfig
Host github.com-sotatek
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_sotatek
  IdentitiesOnly yes

Host github.com-duonghoang
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_duonghoang
  IdentitiesOnly yes
```

```bash
chmod 600 "$HOME/.ssh/config"
ssh -T git@github.com-sotatek
ssh -T git@github.com-duonghoang
```

Lần đầu kết nối, đối chiếu [fingerprint SSH của GitHub](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints) trước khi chấp nhận. Chạy từng lệnh riêng. Kết quả lần lượt phải có **Hi Sotatek-DuongNguyen9!** và **Hi duonghoang231203!**. [GitHub có thể trả mã 1 dù xác thực thành công](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/testing-your-ssh-connection).

Nếu Codex không thể nhập mật khẩu khóa, dùng `ssh-add` với đường dẫn khóa tương ứng trong phiên có SSH agent mà Codex sử dụng. Nếu gặp sai tài khoản, dừng trước khi push. Kiểm tra `ssh -G github.com-sotatek | grep '^identityfile '` và làm tương tự với alias cá nhân. Kiểm tra cả các khóa khai báo trong `Host *`.

#### Chọn đúng remote theo repo

Với repo mới, dùng URL chứa alias ngay khi clone. Lệnh clone skill nằm ở bước 2. Với NoteX FE, dùng lệnh sau nếu cần clone dự án.

```bash
git clone git@github.com-sotatek:sota-labs/notex-interface.git
```

Với repo đã clone, chạy `git remote -v` trong thư mục tương ứng. Nếu origin dùng host chung, chọn **một** lệnh phù hợp sau khi xác nhận đúng owner/repo.

```bash
# Chỉ chạy trong repo NoteX FE
git remote set-url origin git@github.com-sotatek:sota-labs/notex-interface.git
```

```bash
# Chỉ chạy trong repo skill cá nhân
git remote set-url origin git@github.com-duonghoang:duonghoang231203/duong-task-flow.git
```

Trước khi push, kiểm tra URL push thực tế và quyền đọc repo.

```bash
git remote get-url --push --all origin
git ls-remote origin HEAD
```

Nếu có nhiều URL push hoặc alias sai, kiểm tra `git config --get-all remote.origin.pushurl` trước khi tiếp tục. SSH xác định tài khoản kết nối. Tên và email tác giả commit do `git config user.name` và `git config user.email` quyết định riêng.

### 2. Clone skill

```bash
mkdir -p "$HOME/.agents/skills"
git clone git@github.com-duonghoang:duonghoang231203/duong-task-flow.git "$HOME/.agents/skills/duong-task-flow"
```

Nếu đã cài ở `~/.codex/skills/duong-task-flow` như máy gốc, giữ bản đó và dùng đúng đường dẫn khi cấu hình hoặc cập nhật. Tránh cài hai bản cùng tên.

### 3. Tự động áp dụng cho các dự án

Repo chứa skill và [cấu hình cho phép gọi tự động](agents/openai.yaml). Để Codex áp dụng mặc định như máy gốc, chạy đoạn sau một lần. Đoạn lệnh giữ nội dung hiện có và bỏ qua nếu file đã nhắc đến skill.

```bash
codex_dir="${CODEX_HOME:-$HOME/.codex}"
mkdir -p "$codex_dir"
if ! grep -Fq '$duong-task-flow' "$codex_dir/AGENTS.md" 2>/dev/null; then
  cat >> "$codex_dir/AGENTS.md" <<'RULE'

## Personal engineering workflow

For software engineering tasks, automatically read and apply $duong-task-flow from ~/.agents/skills/duong-task-flow/SKILL.md, even when the user does not name it. Match the requested stage, respect explicit instructions and repository rules, and skip unrelated requests.
RULE
fi
```

Mở phiên Codex mới trong dự án cần làm. Nếu máy dùng `AGENTS.override.md` ở cấp cá nhân, kiểm tra quy tắc trong file đang có hiệu lực. Quyền Jira, Figma và các kết nối khác cần thiết lập riêng trên máy mới.

## Cách sử dụng

Thử câu sau để kiểm tra tự động kích hoạt mà không thay đổi dự án.

> Phân tích cấu trúc repo này. Cho biết skill đang áp dụng, đường dẫn SKILL.md và ba điểm cần kiểm tra trước khi sửa code. Chỉ đọc.

Kết quả mong đợi là Codex nhận diện `duong-task-flow`, nêu đúng đường dẫn và giữ nguyên các file. Có thể gọi trực tiếp bằng cách gõ `$duong-task-flow` trước yêu cầu.

| Mục đích | Ví dụ giao việc |
| --- | --- |
| Phân tích | Đọc ticket và Figma này, đối chiếu API, đề xuất câu hỏi cho BE. Chưa code. |
| Sửa lỗi | Tìm nguyên nhân lỗi mất lựa chọn khi reload, sửa và chạy test hồi quy liên quan. |
| Port | Tách component từ main, chưa gắn vào các tab. |
| Kiểm thử | Kiểm tra từng tiêu chí trên localhost, chỉ GET. Ghi rõ phần chưa xác minh. |
| Bàn giao | Tạo PR lên nhánh đích đã chốt, gửi link và kết quả test. |

Skill tuân theo phạm vi được giao. Việc cài đặt không tự cấp quyền push, deploy hoặc cập nhật Jira. Xem [quy trình đầy đủ](SKILL.md).

## Sau khi commit trong NoteX EE

Khi Codex tạo commit nguồn mới cho task NoteX EE, hoặc bạn báo commit cần đưa lên DEV, Codex mặc định tạo nhánh `promote/*` từ `origin/notex-ee-dev`, cherry-pick có truy vết, kiểm tra rồi push qua SSH và mở draft PR vào `notex-ee-dev`. Codex kiểm tra trùng trước khi tạo và trả link kèm mapping SHA. Trên máy mới, cài thêm `$notex-fe-gitflow` để dùng mẫu PR và quy trình kiểm tra chung. Quy định nhánh EE được ưu tiên.

- **“Commit phần sửa TOPX-123”** — tiếp tục đến PR promote DEV.
- **“Chỉ commit local, chưa push”** — dừng sau commit.
- **“Đưa commit abc1234 lên DEV”** — kiểm tra đúng SHA, bỏ qua nếu đã promote.

Quy tắc áp dụng trong phiên Codex, không cài Git hook theo dõi commit bên ngoài và không tự merge hoặc deploy.

## Phân công khi bắt đầu code

DeepSeek mặc định viết code và test, kể cả việc nhỏ. Dương đã cho phép gửi phần source cần thiết sang DeepSeek cho các task của mình mà không cần hỏi lại. Chỉ gửi dữ liệu trong phạm vi task, loại trừ bí mật và tuân thủ hạn chế của repo. Codex chốt phạm vi, điều phối, tích hợp và nghiệm thu.

> Sửa lỗi lưu bộ lọc và bổ sung trạng thái rỗng. Trước khi code, cho biết phần nào giao DeepSeek, phần nào cần làm tuần tự. Cuối cùng báo kết quả kiểm thử.

## Cấu hình DeepSeek trên máy mới

Thực hiện sau khi clone skill. Wrapper gọi lệnh `dsh` bằng profile `headless`. Hướng dẫn đã được kiểm tra với DSH `0.3.0-rc.2` trên macOS. Nếu dùng WSL, cài các công cụ trong cùng môi trường chạy Codex.

### 1. Cài DeepSeek Harness

Nếu đã có `dsh` trong PATH, bỏ qua bước cài npm. Nếu chưa có, cài Node.js và npm theo [hướng dẫn của DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Kiểm tra phiên bản Node.js tương thích trước khi cài CLI.

```bash
node --version
npm view @deepseek-ai/dsh engines
npm install -g @deepseek-ai/dsh
```

Kiểm tra trong terminal của môi trường chạy Codex. Dùng Python 3.11 trở lên.

```bash
command -v dsh
dsh --version
python3 --version
```

Skill [adaptive-agent-orchestrator](https://github.com/SonK4m3/adaptive-agent-orchestrator-kit) bổ sung quy tắc phân công. Có thể kiểm tra wrapper độc lập trước khi cài skill điều phối.

### 2. Cài wrapper và hai module đi kèm

Ba file trong [scripts](scripts) lấy từ [Adaptive Agent Orchestrator Kit phiên bản 6f9b4d4](https://github.com/SonK4m3/adaptive-agent-orchestrator-kit/tree/6f9b4d455fb757fe819be20082adc97c0d30b55f/scripts) theo [giấy phép MIT](scripts/LICENSE).

```bash
src="$HOME/.agents/skills/duong-task-flow/scripts"
dest="${CODEX_HOME:-$HOME/.codex}/scripts"
mkdir -p "$dest"
for file in deepseek_worker.py process_guard.py agent_usage.py; do
  cp -n "$src/$file" "$dest/"
  cmp "$src/$file" "$dest/$file" || echo "Kiểm tra lại $file trước khi tiếp tục"
done
python3 "$dest/deepseek_worker.py" --help
```

Nếu clone ở nơi khác, sửa `src` cho đúng. Lệnh giữ nguyên file cũ. Khi có khác biệt, so sánh và cập nhật đồng bộ cả bộ sau khi sao lưu. Thực hiện lại bước này sau khi pull nếu thư mục scripts thay đổi.

### 3. Lưu API key trên máy cá nhân

Tạo khóa tại [DeepSeek Platform](https://platform.deepseek.com/api_keys). Chạy lệnh sau rồi mở địa chỉ localhost mà terminal hiển thị.

```bash
dsh web
```

Trong **Models**, chọn `deepseek-official`, nhập khóa vào ô API key và lưu. Dùng cùng tài khoản hệ điều hành và cùng `DSH_HOME` cho Web và Codex. Chỉ nhập khóa trong giao diện quản lý thông tin xác thực. Không đưa khóa vào chat, câu lệnh, README, file YAML của profile hoặc Git. Không sao chép cả kho thông tin xác thực từ máy khác.

### 4. Cho phép headless đọc khóa đã lưu

Mở terminal thứ hai. Kiểm tra riêng trạng thái plugin, tránh in toàn bộ cấu hình ra màn hình.

```bash
dsh --profile headless --dump-config | grep -A2 'id: credentials'
```

Nếu thấy `disabled: false`, chuyển sang bước 5. Nếu thấy `disabled: true`, mở file sau bằng trình soạn thảo.

```bash
patch_file="${DSH_HOME:-$HOME/.dsh}/profiles/headless/cordis.patch.yml"
cp -n "$patch_file" "$patch_file.bak" && nano "$patch_file"
```

Nếu nội dung ngoài các dòng chú thích chỉ là `[]`, thay `[]` bằng đoạn bên dưới. Nếu đã có danh sách YAML, sửa mục `credentials` hiện có hoặc thêm mục này ở cùng cấp. Giữ các mục khác và tránh khai báo trùng.

```yaml
- id: credentials
  disabled: false
```

Lưu file rồi chạy lại lệnh kiểm tra. Nếu không có plugin hoặc đường dẫn khác, kiểm tra phiên bản và [tài liệu DSH](https://github.com/deepseek-ai/deepseek-harness) trước khi sửa. Thay đổi này áp dụng cho các phiên headless dùng chung profile trên máy.

### 5. Kiểm tra kết nối và khả năng viết code

Mỗi lần thử gửi một yêu cầu thật, có thể phát sinh phí DeepSeek. Chạy trong thư mục tạm và bỏ biến môi trường khỏi tiến trình thử để xác minh DSH đọc được khóa đã lưu.

```bash
worker="${CODEX_HOME:-$HOME/.codex}/scripts/deepseek_worker.py"
(cd "$(mktemp -d)" && printf '%s\n' 'Reply only READY' |
  env -u DEEPSEEK_API_KEY python3 "$worker" --permission-mode read-only --timeout-seconds 60)
```

Kiểm tra JSON có `status=completed`, `exit_code=0` và `answer=READY`. Sau đó thử giao một tác vụ ghi file độc lập.

```bash
worker="${CODEX_HOME:-$HOME/.codex}/scripts/deepseek_worker.py"
(
  set -e
  cd "$(mktemp -d)"
  git init -q
  printf '%s\n' 'Create only add.py containing exactly one line: def add(a, b): return a + b' |
    env -u DEEPSEEK_API_KEY python3 "$worker" --permission-mode workspace-write --timeout-seconds 90
  grep -Fx 'def add(a, b): return a + b' add.py
  git status --short
)
```

Kết quả mong đợi là worker hoàn thành, dòng code khớp và Git chỉ liệt kê `?? add.py`. Mở phiên Codex mới để sử dụng.

### Xử lý lỗi

| Triệu chứng | Cách kiểm tra |
| --- | --- |
| `dsh CLI not found` | Kiểm tra PATH của Codex, mở lại ứng dụng sau khi cài CLI. |
| `ModuleNotFoundError` | Kiểm tra ba file Python nằm cùng thư mục và đúng phiên bản. |
| `MISSING_CREDENTIAL` hoặc Web chạy được nhưng worker báo `protocol` | Kiểm tra bước 3 và 4. Trong thư mục tạm, thử `env -u DEEPSEEK_API_KEY dsh headless 'Reply only READY'` để xem lỗi gốc. |
| Lỗi xác thực hoặc hết số dư | Kiểm tra khóa, tài khoản và số dư trên DeepSeek Platform. |
| Đọc được nhưng không tạo được file | Kiểm tra thư mục làm việc, quyền ghi và chính sách sandbox. Giữ nguyên các giới hạn bảo vệ. |

Khi DeepSeek không khả dụng, Codex báo lý do và có thể tự triển khai. Thêm “chỉ dùng DeepSeek để code” nếu muốn dừng phần viết code khi đó.

## Cập nhật

```bash
git -C "$HOME/.agents/skills/duong-task-flow" pull --ff-only
```

Mở phiên mới sau khi cập nhật. Nếu Git báo lịch sử phân kỳ, kiểm tra thay đổi local trước khi đồng bộ. Muốn ngừng áp dụng mặc định, xóa riêng quy tắc vừa thêm trong `AGENTS.md`. Skill vẫn có thể được Codex chọn khi phù hợp.

## Figma cho NoteX Web và EE

Workflow dùng [skill đi kèm](bundled/notex-figma-to-code/SKILL.md) khi chưa có bản cài riêng. Trên macOS với Node 22, chạy từ thư mục repo này để chuẩn bị công cụ so sánh giao diện. Hai script trình duyệt dùng Playwright và Chromium của dự án NoteX.

```sh
SKILL="$PWD/bundled/notex-figma-to-code"
npm ci --ignore-scripts --prefix "$SKILL/scripts"
node "$SKILL/scripts/selftest.mjs"
```
