using System;
using System.IO;
using System.Text.RegularExpressions;
using System.Diagnostics;
using System.Security.Cryptography;

using System.Linq;

partial class Tools {
 const string Num=@"(0|[1-9][0-9]{0,8})";
 static int[] Parse(string v){
  var m=Regex.Match(v,"^"+Num+@"\."+Num+@"\."+Num+@"(?:-(beta|rc)\."+Num+@")?\z");
  if(!m.Success)throw new Exception("版本号无效");
  var g=m.Groups;
  return new[]{int.Parse(g[1].Value),int.Parse(g[2].Value),int.Parse(g[3].Value),g[4].Value=="beta"?0:g[4].Value=="rc"?1:2,g[5].Success?int.Parse(g[5].Value):0};
 }
 [STAThread] static int Main(string[] args){

  try{
   var json=File.ReadAllText(args[0]);
   var m=Regex.Match(json,"^\\{\"name\":\"xcpc-hub\",\"version\":\"([0-9a-z.-]+)\",\"main\":\"out/main.cjs\"\\}$");
   if(!m.Success)return 9;
   var v=m.Groups[1].Value;
   var a=Parse(v);var b=Parse(args[1]);
   Console.Write(v);
   for(int i=0;i<a.Length;i++)if(a[i]!=b[i])return a[i]<b[i]?2:1;
   return 0;
  }catch{return 9;}
 }
}
