import android.app.UiAutomation;
import android.graphics.Rect;
import android.util.Base64;
import android.view.accessibility.AccessibilityNodeInfo;

/**
 * Prints the visible screen: one line per node with id, text, label and bounds.
 *
 * Android's own "uiautomator dump" waits for a second without changes. During a call the timer
 * ticks every second, so it never answers. This reads at once. Run by device.py with app_process.
 */
public class UiDump {
  public static void main(String[] args) throws Exception {
    Class<?> type = Class.forName("com.android.uiautomator.core.UiAutomationShellWrapper");
    Object shell = type.getDeclaredConstructor().newInstance();
    type.getMethod("connect").invoke(shell);
    UiAutomation automation = (UiAutomation) type.getMethod("getUiAutomation").invoke(shell);
    AccessibilityNodeInfo root = null;
    for (int i = 0; i < 20 && root == null; i++) {
      root = automation.getRootInActiveWindow();
      if (root == null) Thread.sleep(100);
    }
    StringBuilder out = new StringBuilder();
    if (root != null) print(root, out);
    System.out.println(out.append("END"));
    System.out.flush();
    System.exit(0);
  }

  private static void print(AccessibilityNodeInfo node, StringBuilder out) {
    if (!node.isVisibleToUser()) return;
    Rect b = new Rect();
    node.getBoundsInScreen(b);
    out.append("N ").append(encode(node.getViewIdResourceName())).append(' ')
        .append(encode(node.getText())).append(' ')
        .append(encode(node.getContentDescription())).append(' ')
        .append(b.left).append(',').append(b.top).append(',').append(b.right).append(',').append(b.bottom)
        .append('\n');
    for (int i = 0; i < node.getChildCount(); i++) {
      AccessibilityNodeInfo child = node.getChild(i);
      if (child != null) print(child, out);
    }
  }

  private static String encode(CharSequence s) {
    return s == null || s.length() == 0 ? "-" : Base64.encodeToString(s.toString().getBytes(), Base64.NO_WRAP);
  }
}
