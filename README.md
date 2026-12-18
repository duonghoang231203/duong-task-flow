# Quy trình làm task của Dương

`$duong-task-flow` giúp Codex chọn các bước phù hợp với yêu cầu, từ phân tích ticket, đối chiếu Figma và API đến sửa lỗi, kiểm thử và bàn giao. Nếu chỉ yêu cầu phân tích, Codex dừng trước khi sửa code.

## Cài trên máy khác

Các lệnh dưới đây dùng Bash hoặc Zsh trên macOS, Linux hoặc WSL. Chạy trong cùng môi trường với Codex. Máy cần có Git, OpenSSH, Codex và quyền đọc repo private này.

### 1. Kiểm tra tài khoản GitHub

Nếu máy đã có alias SSH cá nhân, chạy lệnh sau.

```bash
ssh -T git@github.com-duonghoang
```

Nếu chưa có alias, thêm khối dưới đây vào `~/.ssh/config`. Thay đường dẫn `IdentityFile` bằng đường dẫn khóa riêng trên máy mới, có khóa công khai tương ứng đã đăng ký với GitHub cá nhân. Giữ nguyên cấu hình tài khoản công ty.

```sshconfig
Host github.com-duonghoang
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_duonghoang
  IdentitiesOnly yes
```

Chạy lại lệnh kiểm tra. Chỉ tiếp tục khi thấy **Hi duonghoang231203!** GitHub có thể trả mã 1 kèm thông báo không hỗ trợ shell dù xác thực thành công. Nếu thấy tài khoản khác, kiểm tra lại khóa SSH.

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

## Cập nhật

```bash
git -C "$HOME/.agents/skills/duong-task-flow" pull --ff-only
```

Mở phiên mới sau khi cập nhật. Nếu Git báo lịch sử phân kỳ, kiểm tra thay đổi local trước khi đồng bộ. Muốn ngừng áp dụng mặc định, xóa riêng quy tắc vừa thêm trong `AGENTS.md`. Skill vẫn có thể được Codex chọn khi phù hợp.
